import { REFERENCE_DATE } from "@/lib/utils/date";
import { SIMULATED_CONSUMPTION_HISTORY } from "@/lib/data/consumption";
import { SIMULATED_FACILITIES } from "@/lib/data/facilities";
import {
  SIMULATED_BATCHES,
  SIMULATED_FACILITY_MEDICINE_CONFIGS,
} from "@/lib/data/inventory";
import { SIMULATED_MEDICINES } from "@/lib/data/medicines";
import { getScenarioDefinition } from "@/lib/data/scenarios";
import { analyzeFacilityMedicineExpiry } from "@/lib/calculations/expiry";
import { generateProcurementRecommendations } from "@/lib/calculations/procurement";
import { generateRedistributionProposals } from "@/lib/calculations/redistribution";
import {
  assessFacilityMedicineStock,
  calculateAverageDailyConsumption,
} from "@/lib/calculations/stockout";
import type {
  BatchRecord,
  ConsumptionDay,
  DashboardKPIs,
  DeterministicDecisionSummary,
  ExpirySummaryItem,
  Facility,
  FacilityMedicineConfig,
  FacilityOverview,
  Medicine,
  ProcurementRecommendation,
  RedistributionProposal,
  ScenarioDefinition,
  SimulationOverrides,
  StockoutAssessment,
  SupplyIntelligenceSnapshot,
} from "@/types/supply";

interface IndexedDataset {
  batchesByKey: Map<string, BatchRecord[]>;
  historyByKey: Map<string, ConsumptionDay[]>;
  configByKey: Map<string, FacilityMedicineConfig>;
  facilityMap: Map<string, Facility>;
  medicineMap: Map<string, Medicine>;
}

/**
 * Indexes batches, consumption histories, and configs by `facilityId::medicineId`.
 */
function indexSimulatedDataset(): IndexedDataset {
  const batchesByKey = new Map<string, BatchRecord[]>();
  for (const batch of SIMULATED_BATCHES) {
    const key = `${batch.facilityId}::${batch.medicineId}`;
    const list = batchesByKey.get(key) ?? [];
    list.push(batch);
    batchesByKey.set(key, list);
  }

  const historyByKey = new Map<string, ConsumptionDay[]>();
  for (const record of SIMULATED_CONSUMPTION_HISTORY) {
    historyByKey.set(`${record.facilityId}::${record.medicineId}`, record.dailyHistory);
  }

  const configByKey = new Map<string, FacilityMedicineConfig>();
  for (const cfg of SIMULATED_FACILITY_MEDICINE_CONFIGS) {
    configByKey.set(`${cfg.facilityId}::${cfg.medicineId}`, cfg);
  }

  return {
    batchesByKey,
    historyByKey,
    configByKey,
    facilityMap: new Map(SIMULATED_FACILITIES.map((f) => [f.id, f])),
    medicineMap: new Map(SIMULATED_MEDICINES.map((m) => [m.id, m])),
  };
}

function resolveEffectiveMultiplier(
  scenario: ScenarioDefinition,
  medicine: Medicine,
  customMultiplier: number,
): number {
  const categoryMultiplier =
    scenario.categoryDemandMultipliers?.[medicine.category] ?? scenario.demandMultiplier;
  return categoryMultiplier * customMultiplier;
}

/**
 * Evaluates base stockout assessments and FEFO expiry summaries across all facility-medicine pairs.
 */
function evaluateBaseInventory(params: {
  dataset: IndexedDataset;
  scenario: ScenarioDefinition;
  customMultiplier: number;
  overrides: SimulationOverrides;
  referenceDate: string;
}): { baseAssessments: StockoutAssessment[]; expirySummaries: ExpirySummaryItem[] } {
  const { dataset, scenario, customMultiplier, overrides, referenceDate } = params;
  const baseAssessments: StockoutAssessment[] = [];
  const expirySummaries: ExpirySummaryItem[] = [];

  for (const facility of SIMULATED_FACILITIES) {
    for (const medicine of SIMULATED_MEDICINES) {
      const key = `${facility.id}::${medicine.id}`;
      const config = dataset.configByKey.get(key);
      if (!config) {
        continue;
      }

      const batches = dataset.batchesByKey.get(key) ?? [];
      const history = dataset.historyByKey.get(key) ?? [];
      const effectiveMultiplier = resolveEffectiveMultiplier(scenario, medicine, customMultiplier);
      const pairOverride = overrides.facilityMedicineOverrides?.[key];

      const effectiveDaily =
        pairOverride?.dailyConsumptionOverride !== undefined &&
        Number.isFinite(pairOverride.dailyConsumptionOverride) &&
        pairOverride.dailyConsumptionOverride >= 0
          ? Math.round(pairOverride.dailyConsumptionOverride * 100) / 100
          : calculateAverageDailyConsumption(history, effectiveMultiplier).averageDaily;

      const expirySummary = analyzeFacilityMedicineExpiry({
        facility,
        medicine,
        batches,
        averageDailyConsumption: effectiveDaily,
        referenceDate,
      });
      expirySummaries.push(expirySummary);

      const usableStock = expirySummary.totalQuantity - expirySummary.expiredQuantity;
      const assessment = assessFacilityMedicineStock({
        facility,
        medicine,
        config,
        totalBatchStock: expirySummary.totalQuantity,
        expiredStock: expirySummary.expiredQuantity,
        usableStock,
        earliestExpiryDate: expirySummary.earliestUsableExpiryDate,
        daysUntilEarliestExpiry: expirySummary.daysUntilEarliestExpiry,
        consumptionHistory: history,
        demandMultiplier: effectiveMultiplier,
        incomingDelayDays: scenario.incomingDelayDays,
        dailyConsumptionOverride: pairOverride?.dailyConsumptionOverride,
        stockDelta: pairOverride?.stockDelta ?? 0,
        referenceDate,
      });
      baseAssessments.push(assessment);
    }
  }

  return { baseAssessments, expirySummaries };
}

/**
 * Computes net inbound/outbound transfer quantities from approved simulation proposals.
 */
function collectApprovedTransferFlows(
  proposals: RedistributionProposal[],
  approvedTransferIds: string[],
): {
  approvedInboundByKey: Record<string, number>;
  approvedOutboundByKey: Record<string, number>;
} {
  const approvedSet = new Set(approvedTransferIds);
  const approvedInboundByKey: Record<string, number> = {};
  const approvedOutboundByKey: Record<string, number> = {};

  for (const proposal of proposals) {
    if (!approvedSet.has(proposal.id)) {
      continue;
    }
    const destKey = `${proposal.destinationFacilityId}::${proposal.medicineId}`;
    const srcKey = `${proposal.sourceFacilityId}::${proposal.medicineId}`;
    approvedInboundByKey[destKey] =
      (approvedInboundByKey[destKey] ?? 0) + proposal.recommendedQuantity;
    approvedOutboundByKey[srcKey] =
      (approvedOutboundByKey[srcKey] ?? 0) + proposal.recommendedQuantity;
  }

  return { approvedInboundByKey, approvedOutboundByKey };
}

/**
 * Applies approved simulated transfer deltas to produce updated post-transfer assessments.
 */
function applyTransferDeltas(params: {
  baseAssessments: StockoutAssessment[];
  dataset: IndexedDataset;
  scenario: ScenarioDefinition;
  customMultiplier: number;
  overrides: SimulationOverrides;
  approvedInboundByKey: Record<string, number>;
  approvedOutboundByKey: Record<string, number>;
  referenceDate: string;
}): StockoutAssessment[] {
  const {
    baseAssessments,
    dataset,
    scenario,
    customMultiplier,
    overrides,
    approvedInboundByKey,
    approvedOutboundByKey,
    referenceDate,
  } = params;

  return baseAssessments.map((base) => {
    const key = `${base.facilityId}::${base.medicineId}`;
    const transferDelta = (approvedInboundByKey[key] ?? 0) - (approvedOutboundByKey[key] ?? 0);
    if (transferDelta === 0) {
      return base;
    }

    const facility = dataset.facilityMap.get(base.facilityId);
    const medicine = dataset.medicineMap.get(base.medicineId);
    const config = dataset.configByKey.get(key);
    if (!facility || !medicine || !config) {
      return base;
    }

    const history = dataset.historyByKey.get(key) ?? [];
    const effectiveMultiplier = resolveEffectiveMultiplier(scenario, medicine, customMultiplier);
    const pairOverride = overrides.facilityMedicineOverrides?.[key];

    return assessFacilityMedicineStock({
      facility,
      medicine,
      config,
      totalBatchStock: base.totalBatchStock,
      expiredStock: base.expiredStock,
      usableStock: base.usableStock + transferDelta,
      earliestExpiryDate: base.earliestExpiryDate,
      daysUntilEarliestExpiry: base.daysUntilEarliestExpiry,
      consumptionHistory: history,
      demandMultiplier: effectiveMultiplier,
      incomingDelayDays: scenario.incomingDelayDays,
      dailyConsumptionOverride: pairOverride?.dailyConsumptionOverride,
      stockDelta: pairOverride?.stockDelta ?? 0,
      referenceDate,
    });
  });
}

function buildFacilityOverviews(
  assessments: StockoutAssessment[],
  expirySummaries: ExpirySummaryItem[],
): FacilityOverview[] {
  return SIMULATED_FACILITIES.map((facility) => {
    const facAssessments = assessments.filter((a) => a.facilityId === facility.id);
    const facExpiry = expirySummaries.filter((e) => e.facilityId === facility.id);

    const totalUsableUnits = facAssessments.reduce((s, a) => s + a.usableStock, 0);
    const totalCapacityUnits = facAssessments.reduce((s, a) => s + a.maxStorageCapacity, 0);
    const utilizationPct =
      totalCapacityUnits > 0 ? Math.round((totalUsableUnits / totalCapacityUnits) * 100) : 0;

    return {
      facility,
      totalUsableUnits,
      totalCapacityUnits,
      utilizationPct,
      criticalCount: facAssessments.filter((a) => a.riskLevel === "critical").length,
      highRiskCount: facAssessments.filter((a) => a.riskLevel === "high").length,
      moderateRiskCount: facAssessments.filter((a) => a.riskLevel === "moderate").length,
      healthyCount: facAssessments.filter((a) => a.riskLevel === "healthy").length,
      expiringSoonBatches: facExpiry.reduce(
        (s, e) => s + e.batches.filter((b) => b.isExpiringSoon).length,
        0,
      ),
      potentialWastageUnits: facExpiry.reduce((s, e) => s + e.estimatedWastageQuantity, 0),
    };
  });
}

function buildDashboardKpis(params: {
  assessments: StockoutAssessment[];
  expirySummaries: ExpirySummaryItem[];
  activeProposals: RedistributionProposal[];
  procurements: ProcurementRecommendation[];
}): DashboardKPIs {
  const { assessments, expirySummaries, activeProposals, procurements } = params;

  const atRiskMedicines = new Set(
    assessments
      .filter((a) => a.riskLevel === "critical" || a.riskLevel === "high")
      .map((a) => a.medicineId),
  );
  const expiringSoonMedicines = new Set(
    expirySummaries
      .filter((e) => e.expiringWithin30DaysQuantity > 0 || e.expiredQuantity > 0)
      .map((e) => e.medicineId),
  );

  return {
    totalMedicinesTracked: SIMULATED_MEDICINES.length,
    facilitiesConnected: SIMULATED_FACILITIES.length,
    medicinesAtStockoutRisk: atRiskMedicines.size,
    criticalStockoutCount: assessments.filter((a) => a.riskLevel === "critical").length,
    medicinesExpiringSoon: expiringSoonMedicines.size,
    totalPotentialWastageUnits: expirySummaries.reduce(
      (s, e) => s + e.estimatedWastageQuantity,
      0,
    ),
    suggestedTransfersCount: activeProposals.length,
    totalTransferUnits: activeProposals.reduce((s, p) => s + p.recommendedQuantity, 0),
    procurementOrdersRequired: procurements.length,
    estimatedValueProtectedUsd:
      Math.round(activeProposals.reduce((s, p) => s + p.estimatedValueSavedUsd, 0) * 100) / 100,
  };
}

function buildDeterministicSummary(params: {
  scenarioName: string;
  assessments: StockoutAssessment[];
  proposals: RedistributionProposal[];
  procurements: ProcurementRecommendation[];
  expirySummaries: ExpirySummaryItem[];
}): DeterministicDecisionSummary {
  const { scenarioName, assessments, proposals, procurements, expirySummaries } = params;

  const urgentAssessments = [...assessments]
    .filter((a) => a.riskLevel === "critical" || a.riskLevel === "high")
    .sort((a, b) => (a.daysRemaining ?? 999) - (b.daysRemaining ?? 999));

  const topRisks = urgentAssessments.slice(0, 4).map(
    (a) =>
      `${a.medicineName} at ${a.facilityName}: ${a.daysRemaining ?? "N/A"} days remaining (${a.netAvailableStock} ${a.unit} net vs ${a.averageDailyConsumption}/day).`,
  );

  const topTransfers = proposals.slice(0, 4).map(
    (p) =>
      `Move ${p.recommendedQuantity} ${p.unit} of ${p.medicineName} from ${p.sourceFacilityName} to ${p.destinationFacilityName} (${p.transitLeadTimeDays}d transit; recipient runway ${p.recipientDaysBefore ?? "N/A"}d → ${p.recipientDaysAfter ?? "N/A"}d).`,
  );

  const topProcurements = procurements.slice(0, 4).map(
    (o) =>
      `Procure ${o.suggestedOrderQuantity.toLocaleString()} ${o.unit} of ${o.medicineName} for ${o.facilityName} by ${o.recommendedOrderDate} (${o.priority.toUpperCase()}, ${o.effectiveLeadTimeDays}d lead time).`,
  );

  const expiryActions = [...expirySummaries]
    .filter((e) => e.estimatedWastageQuantity > 0)
    .sort((a, b) => b.estimatedWastageQuantity - a.estimatedWastageQuantity)
    .slice(0, 3)
    .map(
      (e) =>
        `${e.medicineName} at ${e.facilityName}: ${e.estimatedWastageQuantity} ${e.unit} estimated at expiry/wastage risk (${e.expiredQuantity} already expired).`,
    );

  const headline =
    urgentAssessments.length > 0
      ? `[${scenarioName}] ${urgentAssessments.length} facility-medicine lines face urgent (<7d) stockout risk; ${proposals.length} redistribution transfer(s) and ${procurements.length} procurement order(s) recommended.`
      : `[${scenarioName}] All facilities maintain >7 days coverage; ${proposals.length} preventive transfer(s) and ${procurements.length} scheduled replenishment(s) identified.`;

  return {
    headline,
    topRisks,
    topTransfers,
    topProcurements,
    expiryActions,
  };
}

/**
 * Evaluates the complete supply-chain intelligence snapshot for a given scenario
 * and optional user simulation overrides. Pure and deterministic.
 */
export function computeSupplySnapshot(params?: {
  scenarioId?: string | null;
  overrides?: SimulationOverrides;
  referenceDate?: string;
}): SupplyIntelligenceSnapshot {
  const referenceDate = params?.referenceDate ?? REFERENCE_DATE;
  const scenario = getScenarioDefinition(params?.scenarioId);
  const overrides = params?.overrides ?? {};

  const customMultiplier =
    overrides.demandMultiplier !== undefined &&
    Number.isFinite(overrides.demandMultiplier) &&
    overrides.demandMultiplier > 0
      ? overrides.demandMultiplier
      : 1;

  const customLeadTimeExtra =
    overrides.supplierLeadTimeExtraDays !== undefined &&
    Number.isFinite(overrides.supplierLeadTimeExtraDays)
      ? overrides.supplierLeadTimeExtraDays
      : 0;

  const dataset = indexSimulatedDataset();
  const { baseAssessments, expirySummaries } = evaluateBaseInventory({
    dataset,
    scenario,
    customMultiplier,
    overrides,
    referenceDate,
  });

  const redistributionProposals = generateRedistributionProposals({
    facilities: SIMULATED_FACILITIES,
    medicines: SIMULATED_MEDICINES,
    assessments: baseAssessments,
    batches: SIMULATED_BATCHES,
    expirySummaries,
    options: {
      referenceDate,
      transferLeadTimeExtraDays: scenario.transferLeadTimeExtraDays,
    },
  });

  const { approvedInboundByKey, approvedOutboundByKey } = collectApprovedTransferFlows(
    redistributionProposals,
    overrides.approvedTransferIds ?? [],
  );

  const effectiveAssessments = applyTransferDeltas({
    baseAssessments,
    dataset,
    scenario,
    customMultiplier,
    overrides,
    approvedInboundByKey,
    approvedOutboundByKey,
    referenceDate,
  });

  const procurementRecommendations = generateProcurementRecommendations({
    medicines: SIMULATED_MEDICINES,
    assessments: baseAssessments,
    options: {
      referenceDate,
      supplierLeadTimeMultiplier: scenario.supplierLeadTimeMultiplier,
      supplierLeadTimeExtraDays: scenario.supplierLeadTimeExtraDays + customLeadTimeExtra,
      approvedInboundByKey,
      approvedOutboundByKey,
    },
  });

  const rejectedSet = new Set(overrides.rejectedTransferIds ?? []);
  const activeProposals = redistributionProposals.filter((p) => !rejectedSet.has(p.id));

  return {
    referenceDate,
    isSimulatedData: true,
    scenario,
    effectiveDemandMultiplier: Math.round(scenario.demandMultiplier * customMultiplier * 100) / 100,
    kpis: buildDashboardKpis({
      assessments: effectiveAssessments,
      expirySummaries,
      activeProposals,
      procurements: procurementRecommendations,
    }),
    facilities: SIMULATED_FACILITIES,
    medicines: SIMULATED_MEDICINES,
    facilityOverviews: buildFacilityOverviews(effectiveAssessments, expirySummaries),
    stockoutAssessments: effectiveAssessments,
    expirySummaries,
    redistributionProposals,
    procurementRecommendations,
    deterministicSummary: buildDeterministicSummary({
      scenarioName: scenario.name,
      assessments: effectiveAssessments,
      proposals: activeProposals,
      procurements: procurementRecommendations,
      expirySummaries,
    }),
  };
}

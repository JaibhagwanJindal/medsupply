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

const INT_FORMATTER = new Intl.NumberFormat("en-US");

interface StaticDatasetIndex {
  batchesByKey: Map<string, BatchRecord[]>;
  historyByKey: Map<string, ConsumptionDay[]>;
  configByKey: Map<string, FacilityMedicineConfig>;
  facilityMap: Map<string, Facility>;
  medicineMap: Map<string, Medicine>;
}

/**
 * Built once at module initialization since simulated baseline tables are immutable.
 */
const STATIC_INDEX: StaticDatasetIndex = (() => {
  const batchesByKey = new Map<string, BatchRecord[]>();
  for (const batch of SIMULATED_BATCHES) {
    const key = `${batch.facilityId}::${batch.medicineId}`;
    const list = batchesByKey.get(key);
    if (list) list.push(batch);
    else batchesByKey.set(key, [batch]);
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
})();

function resolveEffectiveMultiplier(
  scenario: ScenarioDefinition,
  medicine: Medicine,
  customMultiplier: number,
): number {
  return (scenario.categoryDemandMultipliers?.[medicine.category] ?? scenario.demandMultiplier) * customMultiplier;
}

/**
 * Evaluates base stockout assessments and FEFO expiry summaries in a single pass per pair.
 */
function evaluateBaseInventory(params: {
  scenario: ScenarioDefinition;
  customMultiplier: number;
  overrides: SimulationOverrides;
  referenceDate: string;
}): {
  baseAssessments: StockoutAssessment[];
  expirySummaries: ExpirySummaryItem[];
  dailyByKey: Map<string, number>;
} {
  const { scenario, customMultiplier, overrides, referenceDate } = params;
  const baseAssessments: StockoutAssessment[] = [];
  const expirySummaries: ExpirySummaryItem[] = [];
  const dailyByKey = new Map<string, number>();

  for (const facility of SIMULATED_FACILITIES) {
    for (const medicine of SIMULATED_MEDICINES) {
      const key = `${facility.id}::${medicine.id}`;
      const config = STATIC_INDEX.configByKey.get(key);
      if (!config) continue;

      const batches = STATIC_INDEX.batchesByKey.get(key) ?? [];
      const history = STATIC_INDEX.historyByKey.get(key) ?? [];
      const effectiveMultiplier = resolveEffectiveMultiplier(scenario, medicine, customMultiplier);
      const pairOverride = overrides.facilityMedicineOverrides?.[key];

      const hasOverrideDaily =
        pairOverride?.dailyConsumptionOverride !== undefined &&
        Number.isFinite(pairOverride.dailyConsumptionOverride) &&
        pairOverride.dailyConsumptionOverride >= 0;

      const effectiveDaily = hasOverrideDaily
        ? Math.round((pairOverride?.dailyConsumptionOverride ?? 0) * 100) / 100
        : calculateAverageDailyConsumption(history, effectiveMultiplier).averageDaily;

      dailyByKey.set(key, effectiveDaily);

      const expirySummary = analyzeFacilityMedicineExpiry({
        facility,
        medicine,
        batches,
        averageDailyConsumption: effectiveDaily,
        referenceDate,
      });
      expirySummaries.push(expirySummary);

      baseAssessments.push(
        assessFacilityMedicineStock({
          facility,
          medicine,
          config,
          totalBatchStock: expirySummary.totalQuantity,
          expiredStock: expirySummary.expiredQuantity,
          usableStock: expirySummary.totalQuantity - expirySummary.expiredQuantity,
          earliestExpiryDate: expirySummary.earliestUsableExpiryDate,
          daysUntilEarliestExpiry: expirySummary.daysUntilEarliestExpiry,
          consumptionHistory: history,
          demandMultiplier: effectiveMultiplier,
          incomingDelayDays: scenario.incomingDelayDays,
          precomputedDailyAverage: effectiveDaily,
          stockDelta: pairOverride?.stockDelta ?? 0,
          referenceDate,
        }),
      );
    }
  }

  return { baseAssessments, expirySummaries, dailyByKey };
}

function buildFacilityOverviews(
  assessments: StockoutAssessment[],
  expirySummaries: ExpirySummaryItem[],
): FacilityOverview[] {
  const accumulators = new Map<string, FacilityOverview>();
  for (const facility of SIMULATED_FACILITIES) {
    accumulators.set(facility.id, {
      facility,
      totalUsableUnits: 0,
      totalCapacityUnits: 0,
      utilizationPct: 0,
      criticalCount: 0,
      highRiskCount: 0,
      moderateRiskCount: 0,
      healthyCount: 0,
      expiringSoonBatches: 0,
      potentialWastageUnits: 0,
    });
  }

  for (const item of assessments) {
    const ov = accumulators.get(item.facilityId);
    if (!ov) continue;
    ov.totalUsableUnits += item.usableStock;
    ov.totalCapacityUnits += item.maxStorageCapacity;
    if (item.riskLevel === "critical") ov.criticalCount += 1;
    else if (item.riskLevel === "high") ov.highRiskCount += 1;
    else if (item.riskLevel === "moderate") ov.moderateRiskCount += 1;
    else ov.healthyCount += 1;
  }

  for (const exp of expirySummaries) {
    const ov = accumulators.get(exp.facilityId);
    if (!ov) continue;
    ov.potentialWastageUnits += exp.estimatedWastageQuantity;
    for (const b of exp.batches) {
      if (b.isExpiringSoon) ov.expiringSoonBatches += 1;
    }
  }

  const result: FacilityOverview[] = [];
  for (const ov of accumulators.values()) {
    ov.utilizationPct =
      ov.totalCapacityUnits > 0
        ? Math.round((ov.totalUsableUnits / ov.totalCapacityUnits) * 100)
        : 0;
    result.push(ov);
  }
  return result;
}

function buildDashboardKpis(
  assessments: StockoutAssessment[],
  expirySummaries: ExpirySummaryItem[],
  activeProposals: RedistributionProposal[],
  procurements: ProcurementRecommendation[],
): DashboardKPIs {
  const atRiskMedicines = new Set<string>();
  let criticalStockoutCount = 0;
  for (const a of assessments) {
    if (a.riskLevel === "critical") {
      criticalStockoutCount += 1;
      atRiskMedicines.add(a.medicineId);
    } else if (a.riskLevel === "high") {
      atRiskMedicines.add(a.medicineId);
    }
  }

  const expiringSoonMedicines = new Set<string>();
  let totalPotentialWastageUnits = 0;
  for (const e of expirySummaries) {
    totalPotentialWastageUnits += e.estimatedWastageQuantity;
    if (e.expiringWithin30DaysQuantity > 0 || e.expiredQuantity > 0) {
      expiringSoonMedicines.add(e.medicineId);
    }
  }

  let totalTransferUnits = 0;
  let totalValueSaved = 0;
  for (const p of activeProposals) {
    totalTransferUnits += p.recommendedQuantity;
    totalValueSaved += p.estimatedValueSavedUsd;
  }

  return {
    totalMedicinesTracked: SIMULATED_MEDICINES.length,
    facilitiesConnected: SIMULATED_FACILITIES.length,
    medicinesAtStockoutRisk: atRiskMedicines.size,
    criticalStockoutCount,
    medicinesExpiringSoon: expiringSoonMedicines.size,
    totalPotentialWastageUnits,
    suggestedTransfersCount: activeProposals.length,
    totalTransferUnits,
    procurementOrdersRequired: procurements.length,
    estimatedValueProtectedUsd: Math.round(totalValueSaved * 100) / 100,
  };
}

function buildDeterministicSummary(
  scenarioName: string,
  assessments: StockoutAssessment[],
  proposals: RedistributionProposal[],
  procurements: ProcurementRecommendation[],
  expirySummaries: ExpirySummaryItem[],
): DeterministicDecisionSummary {
  const urgentAssessments = assessments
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
      `Procure ${INT_FORMATTER.format(o.suggestedOrderQuantity)} ${o.unit} of ${o.medicineName} for ${o.facilityName} by ${o.recommendedOrderDate} (${o.priority.toUpperCase()}, ${o.effectiveLeadTimeDays}d lead time).`,
  );

  const expiryActions = expirySummaries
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

  return { headline, topRisks, topTransfers, topProcurements, expiryActions };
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

  const { baseAssessments, expirySummaries, dailyByKey } = evaluateBaseInventory({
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

  const approvedSet = new Set(overrides.approvedTransferIds ?? []);
  const approvedInboundByKey: Record<string, number> = {};
  const approvedOutboundByKey: Record<string, number> = {};

  if (approvedSet.size > 0) {
    for (const proposal of redistributionProposals) {
      if (!approvedSet.has(proposal.id)) continue;
      const destKey = `${proposal.destinationFacilityId}::${proposal.medicineId}`;
      const srcKey = `${proposal.sourceFacilityId}::${proposal.medicineId}`;
      approvedInboundByKey[destKey] =
        (approvedInboundByKey[destKey] ?? 0) + proposal.recommendedQuantity;
      approvedOutboundByKey[srcKey] =
        (approvedOutboundByKey[srcKey] ?? 0) + proposal.recommendedQuantity;
    }
  }

  const effectiveAssessments =
    approvedSet.size === 0
      ? baseAssessments
      : baseAssessments.map((base) => {
          const key = `${base.facilityId}::${base.medicineId}`;
          const transferDelta = (approvedInboundByKey[key] ?? 0) - (approvedOutboundByKey[key] ?? 0);
          if (transferDelta === 0) return base;

          const facility = STATIC_INDEX.facilityMap.get(base.facilityId);
          const medicine = STATIC_INDEX.medicineMap.get(base.medicineId);
          const config = STATIC_INDEX.configByKey.get(key);
          if (!facility || !medicine || !config) return base;

          return assessFacilityMedicineStock({
            facility,
            medicine,
            config,
            totalBatchStock: base.totalBatchStock,
            expiredStock: base.expiredStock,
            usableStock: base.usableStock + transferDelta,
            earliestExpiryDate: base.earliestExpiryDate,
            daysUntilEarliestExpiry: base.daysUntilEarliestExpiry,
            consumptionHistory: STATIC_INDEX.historyByKey.get(key) ?? [],
            demandMultiplier: resolveEffectiveMultiplier(scenario, medicine, customMultiplier),
            incomingDelayDays: scenario.incomingDelayDays,
            precomputedDailyAverage: dailyByKey.get(key),
            stockDelta: overrides.facilityMedicineOverrides?.[key]?.stockDelta ?? 0,
            referenceDate,
          });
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
  const activeProposals =
    rejectedSet.size === 0
      ? redistributionProposals
      : redistributionProposals.filter((p) => !rejectedSet.has(p.id));

  return {
    referenceDate,
    isSimulatedData: true,
    scenario,
    effectiveDemandMultiplier: Math.round(scenario.demandMultiplier * customMultiplier * 100) / 100,
    kpis: buildDashboardKpis(
      effectiveAssessments,
      expirySummaries,
      activeProposals,
      procurementRecommendations,
    ),
    facilities: SIMULATED_FACILITIES,
    medicines: SIMULATED_MEDICINES,
    facilityOverviews: buildFacilityOverviews(effectiveAssessments, expirySummaries),
    stockoutAssessments: effectiveAssessments,
    expirySummaries,
    redistributionProposals,
    procurementRecommendations,
    deterministicSummary: buildDeterministicSummary(
      scenario.name,
      effectiveAssessments,
      activeProposals,
      procurementRecommendations,
      expirySummaries,
    ),
  };
}

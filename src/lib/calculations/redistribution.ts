import { REFERENCE_DATE, addDaysIso } from "@/lib/utils/date";
import { calculateDaysUntilExpiry, sortBatchesFEFO } from "./expiry";
import { calculateDaysRemaining, classifyStockoutRisk } from "./stockout";
import type {
  BatchRecord,
  ExpirySummaryItem,
  Facility,
  Medicine,
  RedistributionConstraintCheck,
  RedistributionProposal,
  StockoutAssessment,
} from "@/types/supply";

export interface RedistributionOptions {
  referenceDate?: string;
  targetCoverageDays?: number;
  donorSafetyDays?: number;
  minShelfLifeAfterArrivalDays?: number;
  transferLeadTimeExtraDays?: number;
  minTransferQuantity?: number;
}

const DEFAULT_OPTIONS: Required<RedistributionOptions> = {
  referenceDate: REFERENCE_DATE,
  targetCoverageDays: 14,
  donorSafetyDays: 7,
  minShelfLifeAfterArrivalDays: 3,
  transferLeadTimeExtraDays: 0,
  minTransferQuantity: 5,
};

interface FefoAllocationResult {
  allocatedQty: number;
  batchIdsUsed: string[];
  earliestBatchExpiry: string | null;
}

/**
 * Calculates recipient shortfall covering the 14-day window plus any urgent bridge
 * demand before confirmed incoming deliveries arrive.
 */
export function computeRecipientShortfall(
  recipient: StockoutAssessment,
  targetCoverageDays: number,
): number {
  const targetStock =
    recipient.safetyStock + Math.ceil(recipient.averageDailyConsumption * targetCoverageDays);

  const incomingInWindow =
    recipient.incomingEtaDays !== null && recipient.incomingEtaDays <= targetCoverageDays
      ? recipient.confirmedIncomingStock
      : 0;

  const totalWindowShortfall = Math.max(
    0,
    Math.ceil(targetStock - recipient.netAvailableStock - incomingInWindow),
  );

  const needsBridgeBeforeIncoming =
    recipient.incomingEtaDays !== null &&
    recipient.averageDailyConsumption > 0 &&
    (recipient.daysRemaining ?? 0) < recipient.incomingEtaDays;

  if (!needsBridgeBeforeIncoming || recipient.incomingEtaDays === null) {
    return totalWindowShortfall;
  }

  const bridgeShortfall = Math.max(
    0,
    Math.ceil(
      recipient.averageDailyConsumption * recipient.incomingEtaDays -
        recipient.netAvailableStock +
        recipient.safetyStock * 0.5,
    ),
  );

  return Math.max(totalWindowShortfall, bridgeShortfall);
}

/**
 * Computes transferable donor surplus while strictly protecting donor safety stock
 * and a post-transfer demand buffer.
 */
function computeDonorSurpluses(
  assessments: StockoutAssessment[],
  donorSafetyDays: number,
): Map<string, number> {
  const surpluses = new Map<string, number>();
  for (const item of assessments) {
    const minRetained = item.safetyStock + Math.ceil(item.averageDailyConsumption * donorSafetyDays);
    const surplus = Math.max(0, Math.floor(item.netAvailableStock - minRetained));
    surpluses.set(item.facilityId, surplus);
  }
  return surpluses;
}

/**
 * Allocates non-expired donor batches in FEFO order while verifying transit shelf-life
 * and recipient consumption capacity before batch expiry.
 */
function allocateFefoBatches(params: {
  donorBatches: BatchRecord[];
  donorUsedBatchQuantities: Map<string, number>;
  maxTransferQuantity: number;
  transitLeadTimeDays: number;
  minShelfLifeAfterArrivalDays: number;
  recipientDailyConsumption: number;
  referenceDate: string;
}): FefoAllocationResult {
  const {
    donorBatches,
    donorUsedBatchQuantities,
    maxTransferQuantity,
    transitLeadTimeDays,
    minShelfLifeAfterArrivalDays,
    recipientDailyConsumption,
    referenceDate,
  } = params;

  const { usableFefo } = sortBatchesFEFO(donorBatches, referenceDate);
  let allocatedQty = 0;
  const batchIdsUsed: string[] = [];
  let earliestBatchExpiry: string | null = null;

  for (const batch of usableFefo) {
    if (allocatedQty >= maxTransferQuantity) {
      break;
    }

    const alreadyUsed = donorUsedBatchQuantities.get(batch.batchId) ?? 0;
    const batchAvailable = Math.max(0, batch.quantity - alreadyUsed);
    if (batchAvailable <= 0) {
      continue;
    }

    const daysUntilExpiry = calculateDaysUntilExpiry(batch.expiryDate, referenceDate);
    if (daysUntilExpiry <= transitLeadTimeDays + minShelfLifeAfterArrivalDays) {
      continue;
    }

    const usableWindowAtRecipient = daysUntilExpiry - transitLeadTimeDays;
    const maxConsumableByRecipient =
      recipientDailyConsumption > 0
        ? Math.floor(usableWindowAtRecipient * recipientDailyConsumption)
        : batchAvailable;

    const takeQty = Math.min(
      batchAvailable,
      maxTransferQuantity - allocatedQty,
      maxConsumableByRecipient,
    );

    if (takeQty <= 0) {
      continue;
    }

    allocatedQty += takeQty;
    donorUsedBatchQuantities.set(batch.batchId, alreadyUsed + takeQty);
    batchIdsUsed.push(batch.batchId);
    earliestBatchExpiry ??= batch.expiryDate;
  }

  return { allocatedQty, batchIdsUsed, earliestBatchExpiry };
}

/**
 * Builds transparent constraint verification checks for an approved transfer candidate.
 */
function buildConstraintChecks(params: {
  sourceFacility: Facility;
  destFacility: Facility;
  medicine: Medicine;
  donor: StockoutAssessment;
  donorStockAfter: number;
  recipient: StockoutAssessment;
  shortfall: number;
  targetCoverageDays: number;
  allocatedQty: number;
  recipientHeadroom: number;
  transitLeadTimeDays: number;
  fitsBeforeDeadline: boolean;
  batchIdsUsed: string[];
  earliestBatchExpiry: string;
}): RedistributionConstraintCheck[] {
  const {
    sourceFacility,
    destFacility,
    medicine,
    donor,
    donorStockAfter,
    recipient,
    shortfall,
    targetCoverageDays,
    allocatedQty,
    recipientHeadroom,
    transitLeadTimeDays,
    fitsBeforeDeadline,
    batchIdsUsed,
    earliestBatchExpiry,
  } = params;

  return [
    {
      name: "Donor Safety Stock",
      passed: donorStockAfter >= donor.safetyStock,
      detail: `${sourceFacility.shortName} retains ${donorStockAfter} ${medicine.unit} (safety floor: ${donor.safetyStock}).`,
    },
    {
      name: "Recipient Demand Need",
      passed: shortfall > 0,
      detail: `${destFacility.shortName} needs ${shortfall} ${medicine.unit} for ${targetCoverageDays}-day coverage.`,
    },
    {
      name: "Recipient Storage Capacity",
      passed: allocatedQty <= recipientHeadroom,
      detail: `${allocatedQty} ${medicine.unit} fits within ${recipientHeadroom} ${medicine.unit} available capacity.`,
    },
    {
      name: "Transit vs Stockout Window",
      passed: fitsBeforeDeadline,
      detail: `${transitLeadTimeDays}-day transit vs ${recipient.daysRemaining ?? "N/A"} days remaining at ${destFacility.shortName}.`,
    },
    {
      name: "FEFO Batch Expiry",
      passed: true,
      detail: `Uses FEFO batch(es) ${batchIdsUsed.join(", ")} (earliest expiry ${earliestBatchExpiry}), excluding any expired stock.`,
    },
  ];
}

/**
 * Constructs a scored, self-explaining RedistributionProposal from verified parameters.
 */
function createProposalRecord(params: {
  medicine: Medicine;
  sourceFacility: Facility;
  destFacility: Facility;
  donor: StockoutAssessment;
  recipient: StockoutAssessment;
  allocatedQty: number;
  transitLeadTimeDays: number;
  shortfall: number;
  recipientHeadroom: number;
  fitsBeforeDeadline: boolean;
  batchIdsUsed: string[];
  earliestBatchExpiry: string;
  donorWastageRisk: number;
  opts: Required<RedistributionOptions>;
}): RedistributionProposal {
  const {
    medicine,
    sourceFacility,
    destFacility,
    donor,
    recipient,
    allocatedQty,
    transitLeadTimeDays,
    shortfall,
    recipientHeadroom,
    fitsBeforeDeadline,
    batchIdsUsed,
    earliestBatchExpiry,
    donorWastageRisk,
    opts,
  } = params;

  const donorStockAfter = Math.round((donor.netAvailableStock - allocatedQty) * 100) / 100;
  const donorDaysAfter = calculateDaysRemaining(donorStockAfter, donor.averageDailyConsumption);
  const recipientStockAfter =
    Math.round((recipient.netAvailableStock + allocatedQty) * 100) / 100;
  const recipientDaysAfter = calculateDaysRemaining(
    recipientStockAfter,
    recipient.averageDailyConsumption,
  );
  const recipientRiskAfter = classifyStockoutRisk(recipientStockAfter, recipientDaysAfter);

  const wastagePreventedUnits = Math.min(allocatedQty, donorWastageRisk);
  const estimatedValueSavedUsd = Math.round(allocatedQty * medicine.unitCostUsd * 100) / 100;

  const priority: RedistributionProposal["priority"] =
    recipient.riskLevel === "critical"
      ? "critical"
      : recipient.riskLevel === "high"
        ? "high"
        : "moderate";

  const priorityWeight = priority === "critical" ? 1000 : priority === "high" ? 500 : 200;
  const score = Math.round(
    priorityWeight +
      wastagePreventedUnits * 0.5 +
      ((recipientDaysAfter ?? 30) - (recipient.daysRemaining ?? 0)) * 10 -
      transitLeadTimeDays * 15,
  );

  const checks = buildConstraintChecks({
    sourceFacility,
    destFacility,
    medicine,
    donor,
    donorStockAfter,
    recipient,
    shortfall,
    targetCoverageDays: opts.targetCoverageDays,
    allocatedQty,
    recipientHeadroom,
    transitLeadTimeDays,
    fitsBeforeDeadline,
    batchIdsUsed,
    earliestBatchExpiry,
  });

  const wastageClause =
    wastagePreventedUnits > 0
      ? ` Also prevents ~${wastagePreventedUnits} ${medicine.unit} of potential donor expiry wastage.`
      : "";

  const explanation =
    `Transfer ${allocatedQty} ${medicine.unit} of ${medicine.name} from ${sourceFacility.name} to ${destFacility.name} (${transitLeadTimeDays}-day transit). ` +
    `${destFacility.shortName} runway improves from ${recipient.daysRemaining ?? "N/A"}d (${recipient.riskLevel}) to ${recipientDaysAfter ?? "N/A"}d (${recipientRiskAfter}), ` +
    `while ${sourceFacility.shortName} stays safely above its ${donor.safetyStock} ${medicine.unit} safety stock (${donorDaysAfter ?? "N/A"}d remaining).${wastageClause}`;

  return {
    id: `TRF-${medicine.id}-${sourceFacility.shortName}-${destFacility.shortName}`,
    medicineId: medicine.id,
    medicineName: medicine.name,
    category: medicine.category,
    unit: medicine.unit,
    sourceFacilityId: sourceFacility.id,
    sourceFacilityName: sourceFacility.name,
    destinationFacilityId: destFacility.id,
    destinationFacilityName: destFacility.name,
    recommendedQuantity: allocatedQty,
    transitLeadTimeDays,
    estimatedArrivalDate: addDaysIso(opts.referenceDate, transitLeadTimeDays),
    donorStockBefore: donor.netAvailableStock,
    donorStockAfter,
    donorSafetyStock: donor.safetyStock,
    donorDaysBefore: donor.daysRemaining,
    donorDaysAfter,
    recipientStockBefore: recipient.netAvailableStock,
    recipientStockAfter,
    recipientDaysBefore: recipient.daysRemaining,
    recipientDaysAfter,
    recipientRiskBefore: recipient.riskLevel,
    recipientRiskAfter,
    wastagePreventedUnits,
    estimatedValueSavedUsd,
    batchIdsUsed,
    earliestBatchExpiry,
    priority,
    score,
    checks,
    explanation,
  };
}

/**
 * Generates ranked redistribution proposals for a single medicine across all connected facilities.
 */
function buildProposalsForMedicine(params: {
  medicine: Medicine;
  medAssessments: StockoutAssessment[];
  batches: BatchRecord[];
  facilityMap: Map<string, Facility>;
  expiryMap: Map<string, ExpirySummaryItem>;
  opts: Required<RedistributionOptions>;
}): RedistributionProposal[] {
  const { medicine, medAssessments, batches, facilityMap, expiryMap, opts } = params;

  const recipients = medAssessments
    .filter((a) => {
      const needsCoverage =
        a.daysRemaining !== null
          ? a.daysRemaining < opts.targetCoverageDays
          : a.netAvailableStock < a.safetyStock;
      return a.riskLevel !== "healthy" || needsCoverage;
    })
    .sort((a, b) => (a.daysRemaining ?? 999) - (b.daysRemaining ?? 999));

  if (recipients.length === 0) {
    return [];
  }

  const donorSurpluses = computeDonorSurpluses(medAssessments, opts.donorSafetyDays);
  const donorUsedBatchQuantities = new Map<string, number>();
  const proposals: RedistributionProposal[] = [];

  for (const recipient of recipients) {
    const initialShortfall = computeRecipientShortfall(recipient, opts.targetCoverageDays);
    const initialHeadroom = Math.max(0, recipient.maxStorageCapacity - recipient.usableStock);
    let remainingNeed = initialShortfall;
    let remainingHeadroom = initialHeadroom;

    if (remainingNeed < opts.minTransferQuantity || remainingHeadroom < opts.minTransferQuantity) {
      continue;
    }

    const candidateDonors = medAssessments
      .filter((d) => d.facilityId !== recipient.facilityId)
      .filter((d) => (donorSurpluses.get(d.facilityId) ?? 0) >= opts.minTransferQuantity)
      .sort((a, b) => {
        const aWaste = expiryMap.get(`${a.facilityId}::${medicine.id}`)?.estimatedWastageQuantity ?? 0;
        const bWaste = expiryMap.get(`${b.facilityId}::${medicine.id}`)?.estimatedWastageQuantity ?? 0;
        if (bWaste !== aWaste) {
          return bWaste - aWaste;
        }
        return (donorSurpluses.get(b.facilityId) ?? 0) - (donorSurpluses.get(a.facilityId) ?? 0);
      });

    for (const donor of candidateDonors) {
      if (remainingNeed < opts.minTransferQuantity || remainingHeadroom < opts.minTransferQuantity) {
        break;
      }

      const sourceFacility = facilityMap.get(donor.facilityId);
      const destFacility = facilityMap.get(recipient.facilityId);
      if (!sourceFacility || !destFacility) {
        continue;
      }

      const baseTransit = sourceFacility.transitLeadTimeDays[destFacility.id];
      if (baseTransit === undefined || baseTransit <= 0) {
        continue;
      }

      const transitLeadTimeDays = baseTransit + opts.transferLeadTimeExtraDays;
      const fitsBeforeDeadline =
        recipient.daysRemaining === null || transitLeadTimeDays <= recipient.daysRemaining + 1;
      if (!fitsBeforeDeadline) {
        continue;
      }

      const donorSurplus = donorSurpluses.get(donor.facilityId) ?? 0;
      const maxTransfer = Math.min(donorSurplus, remainingNeed, remainingHeadroom);
      if (maxTransfer < opts.minTransferQuantity) {
        continue;
      }

      const donorBatches = batches.filter(
        (b) => b.facilityId === donor.facilityId && b.medicineId === medicine.id,
      );
      const allocation = allocateFefoBatches({
        donorBatches,
        donorUsedBatchQuantities,
        maxTransferQuantity: maxTransfer,
        transitLeadTimeDays,
        minShelfLifeAfterArrivalDays: opts.minShelfLifeAfterArrivalDays,
        recipientDailyConsumption: recipient.averageDailyConsumption,
        referenceDate: opts.referenceDate,
      });

      if (
        allocation.allocatedQty < opts.minTransferQuantity ||
        allocation.earliestBatchExpiry === null
      ) {
        continue;
      }

      donorSurpluses.set(donor.facilityId, donorSurplus - allocation.allocatedQty);
      remainingNeed -= allocation.allocatedQty;
      remainingHeadroom -= allocation.allocatedQty;

      const donorWastageRisk =
        expiryMap.get(`${donor.facilityId}::${medicine.id}`)?.estimatedWastageQuantity ?? 0;

      proposals.push(
        createProposalRecord({
          medicine,
          sourceFacility,
          destFacility,
          donor,
          recipient,
          allocatedQty: allocation.allocatedQty,
          transitLeadTimeDays,
          shortfall: initialShortfall,
          recipientHeadroom: initialHeadroom,
          fitsBeforeDeadline,
          batchIdsUsed: allocation.batchIdsUsed,
          earliestBatchExpiry: allocation.earliestBatchExpiry,
          donorWastageRisk,
          opts,
        }),
      );
    }
  }

  return proposals;
}

/**
 * Generates deterministic, constraint-verified inter-facility redistribution proposals.
 * Checks donor safety stock, donor demand buffer, recipient demand, storage capacity,
 * transit lead time, and FEFO batch expiry constraints.
 */
export function generateRedistributionProposals(params: {
  facilities: Facility[];
  medicines: Medicine[];
  assessments: StockoutAssessment[];
  batches: BatchRecord[];
  expirySummaries: ExpirySummaryItem[];
  options?: RedistributionOptions;
}): RedistributionProposal[] {
  const { facilities, medicines, assessments, batches, expirySummaries, options } = params;
  const opts = { ...DEFAULT_OPTIONS, ...options };

  const facilityMap = new Map(facilities.map((f) => [f.id, f]));
  const expiryMap = new Map(
    expirySummaries.map((e) => [`${e.facilityId}::${e.medicineId}`, e]),
  );

  const proposals = medicines.flatMap((medicine) =>
    buildProposalsForMedicine({
      medicine,
      medAssessments: assessments.filter((a) => a.medicineId === medicine.id),
      batches,
      facilityMap,
      expiryMap,
      opts,
    }),
  );

  proposals.sort((a, b) => b.score - a.score);
  return proposals;
}

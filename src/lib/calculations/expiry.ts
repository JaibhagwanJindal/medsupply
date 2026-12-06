import { REFERENCE_DATE, diffDaysUtc } from "@/lib/utils/date";
import type {
  BatchExpiryAnalysis,
  BatchRecord,
  ExpirySummaryItem,
  Facility,
  Medicine,
} from "@/types/supply";

export const DEFAULT_EXPIRY_WARNING_DAYS = 30;

/**
 * Computes integer days until a batch expires relative to referenceDate.
 * Negative or zero means the batch has already expired on or before referenceDate.
 */
export function calculateDaysUntilExpiry(
  expiryDate: string,
  referenceDate: string = REFERENCE_DATE,
): number {
  return diffDaysUtc(expiryDate, referenceDate);
}

/**
 * Separates expired batches from usable batches and sorts usable batches by
 * First Expiry, First Out (FEFO) order.
 */
export function sortBatchesFEFO(
  batches: BatchRecord[],
  referenceDate: string = REFERENCE_DATE,
): { usableFefo: BatchRecord[]; expired: BatchRecord[] } {
  const usable: BatchRecord[] = [];
  const expired: BatchRecord[] = [];

  for (const batch of batches) {
    if (batch.quantity <= 0) {
      continue;
    }
    const days = calculateDaysUntilExpiry(batch.expiryDate, referenceDate);
    if (days <= 0) {
      expired.push(batch);
    } else {
      usable.push(batch);
    }
  }

  usable.sort((a, b) => {
    const cmp = a.expiryDate.localeCompare(b.expiryDate);
    return cmp !== 0 ? cmp : a.batchId.localeCompare(b.batchId);
  });

  expired.sort((a, b) => a.expiryDate.localeCompare(b.expiryDate));

  return { usableFefo: usable, expired };
}

/**
 * Analyzes batch-level expiry exposure and potential wastage using sequential FEFO consumption.
 * Rather than assuming all stock expiring within 30 days is wasted, calculates how much of each
 * batch will realistically be consumed before its expiry date given daily usage.
 */
export function analyzeFacilityMedicineExpiry(params: {
  facility: Facility;
  medicine: Medicine;
  batches: BatchRecord[];
  averageDailyConsumption: number;
  referenceDate?: string;
  warningWindowDays?: number;
}): ExpirySummaryItem {
  const {
    facility,
    medicine,
    batches,
    averageDailyConsumption,
    referenceDate = REFERENCE_DATE,
    warningWindowDays = DEFAULT_EXPIRY_WARNING_DAYS,
  } = params;

  const safeDaily =
    Number.isFinite(averageDailyConsumption) && averageDailyConsumption > 0
      ? averageDailyConsumption
      : 0;

  const { usableFefo, expired } = sortBatchesFEFO(batches, referenceDate);
  const analyzedBatches: BatchExpiryAnalysis[] = [];

  let expiredQuantity = 0;
  for (const batch of expired) {
    const days = calculateDaysUntilExpiry(batch.expiryDate, referenceDate);
    expiredQuantity += batch.quantity;
    analyzedBatches.push({
      batchId: batch.batchId,
      medicineId: medicine.id,
      medicineName: medicine.name,
      facilityId: facility.id,
      facilityName: facility.name,
      unit: medicine.unit,
      quantity: batch.quantity,
      manufacturingDate: batch.manufacturingDate,
      expiryDate: batch.expiryDate,
      daysUntilExpiry: days,
      isExpired: true,
      isExpiringSoon: false,
      fefoRank: null,
      estimatedUsedBeforeExpiry: 0,
      potentialWastage: batch.quantity,
      utilizationRatePct: 0,
      status: "expired",
    });
  }

  // Sequential FEFO consumption across usable batches
  let currentDayOffset = 0;
  let totalQuantity = expiredQuantity;
  let expiringWithin30DaysQuantity = 0;
  let estimatedWastageQuantity = expiredQuantity;
  let estimatedUsableBeforeExpiry = 0;

  usableFefo.forEach((batch, index) => {
    const daysUntilExpiry = calculateDaysUntilExpiry(batch.expiryDate, referenceDate);
    const isExpiringSoon = daysUntilExpiry <= warningWindowDays;

    const activeWindowDays = Math.max(0, daysUntilExpiry - currentDayOffset);
    const maxConsumable = safeDaily > 0 ? activeWindowDays * safeDaily : 0;
    const estimatedUsed = Math.min(batch.quantity, Math.floor(maxConsumable));
    const potentialWastage = Math.max(0, batch.quantity - estimatedUsed);

    if (safeDaily > 0) {
      currentDayOffset += estimatedUsed / safeDaily;
    }

    totalQuantity += batch.quantity;
    if (isExpiringSoon) {
      expiringWithin30DaysQuantity += batch.quantity;
    }
    estimatedWastageQuantity += potentialWastage;
    estimatedUsableBeforeExpiry += estimatedUsed;

    const utilizationRatePct =
      batch.quantity > 0 ? Math.round((estimatedUsed / batch.quantity) * 100) : 100;

    let status: BatchExpiryAnalysis["status"] = "healthy";
    if (potentialWastage > 0) {
      status = "wastage-risk";
    } else if (isExpiringSoon) {
      status = "expiring-soon-consumed";
    }

    analyzedBatches.push({
      batchId: batch.batchId,
      medicineId: medicine.id,
      medicineName: medicine.name,
      facilityId: facility.id,
      facilityName: facility.name,
      unit: medicine.unit,
      quantity: batch.quantity,
      manufacturingDate: batch.manufacturingDate,
      expiryDate: batch.expiryDate,
      daysUntilExpiry,
      isExpired: false,
      isExpiringSoon,
      fefoRank: index + 1,
      estimatedUsedBeforeExpiry: estimatedUsed,
      potentialWastage,
      utilizationRatePct,
      status,
    });
  });

  const earliestUsable = usableFefo[0] ?? null;
  const earliestUsableExpiryDate = earliestUsable ? earliestUsable.expiryDate : null;
  const daysUntilEarliestExpiry = earliestUsable
    ? calculateDaysUntilExpiry(earliestUsable.expiryDate, referenceDate)
    : null;

  const recommendations: string[] = [];
  if (expiredQuantity > 0) {
    recommendations.push(
      `Quarantine and exclude ${expiredQuantity} ${medicine.unit} from expired batch(es); do not dispense or transfer.`,
    );
  }
  const wastageBatches = analyzedBatches.filter((b) => !b.isExpired && b.potentialWastage > 0);
  if (wastageBatches.length > 0) {
    const totalWastage = wastageBatches.reduce((sum, b) => sum + b.potentialWastage, 0);
    recommendations.push(
      `Prioritize FEFO dispensing of ${wastageBatches[0].batchId} and evaluate redistributing up to ${totalWastage} ${medicine.unit} at risk of expiring unused.`,
    );
  } else if (expiringWithin30DaysQuantity > 0) {
    recommendations.push(
      `Enforce FEFO order on ${usableFefo[0]?.batchId}: all ${expiringWithin30DaysQuantity} ${medicine.unit} expiring within ${warningWindowDays} days are projected to be consumed before expiry.`,
    );
  }

  return {
    facilityId: facility.id,
    facilityName: facility.name,
    medicineId: medicine.id,
    medicineName: medicine.name,
    unit: medicine.unit,
    totalQuantity,
    expiredQuantity,
    expiringWithin30DaysQuantity,
    estimatedWastageQuantity,
    estimatedUsableBeforeExpiry,
    earliestUsableExpiryDate,
    daysUntilEarliestExpiry,
    batches: analyzedBatches,
    recommendations,
  };
}

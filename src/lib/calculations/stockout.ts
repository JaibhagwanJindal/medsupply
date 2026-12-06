import { REFERENCE_DATE, addDaysIso } from "@/lib/utils/date";
import type {
  ConsumptionDay,
  Facility,
  FacilityMedicineConfig,
  ForecastPoint,
  Medicine,
  RiskLevel,
  StockoutAssessment,
} from "@/types/supply";

export interface StockoutThresholds {
  criticalDays: number;
  highDays: number;
  moderateDays: number;
}

export const DEFAULT_STOCKOUT_THRESHOLDS: StockoutThresholds = {
  criticalDays: 3,
  highDays: 7,
  moderateDays: 14,
};

/**
 * Computes net available stock after subtracting reserved stock.
 * Clamps negative or invalid values to zero and records diagnostic warnings.
 */
export function calculateNetAvailableStock(
  usableStock: number,
  reservedStock: number,
): { netAvailable: number; warnings: string[] } {
  const warnings: string[] = [];

  let safeUsable = usableStock;
  if (!Number.isFinite(safeUsable) || safeUsable < 0) {
    warnings.push("Invalid or negative usable stock detected; clamped to 0.");
    safeUsable = 0;
  }

  let safeReserved = reservedStock;
  if (!Number.isFinite(safeReserved) || safeReserved < 0) {
    warnings.push("Invalid or negative reserved stock detected; clamped to 0.");
    safeReserved = 0;
  }

  if (safeReserved > safeUsable) {
    warnings.push(
      `Reserved stock (${safeReserved}) exceeds usable stock (${safeUsable}); net available is 0.`,
    );
  }

  const netAvailable = Math.max(0, Math.round((safeUsable - safeReserved) * 100) / 100);
  return { netAvailable, warnings };
}

/**
 * Computes average daily consumption from historical records with an optional scenario multiplier.
 * Ignores negative or non-finite entries and emits warnings.
 */
export function calculateAverageDailyConsumption(
  history: ConsumptionDay[],
  demandMultiplier = 1,
): { averageDaily: number; warnings: string[] } {
  const warnings: string[] = [];
  const safeMultiplier =
    Number.isFinite(demandMultiplier) && demandMultiplier >= 0 ? demandMultiplier : 1;

  if (!Array.isArray(history) || history.length === 0) {
    warnings.push("No historical consumption records found; daily consumption treated as 0.");
    return { averageDaily: 0, warnings };
  }

  let sum = 0;
  let validCount = 0;
  let invalidCount = 0;

  for (const day of history) {
    if (!day || !Number.isFinite(day.unitsConsumed) || day.unitsConsumed < 0) {
      invalidCount += 1;
      continue;
    }
    sum += day.unitsConsumed;
    validCount += 1;
  }

  if (invalidCount > 0) {
    warnings.push(`Ignored ${invalidCount} invalid or negative consumption record(s).`);
  }

  if (validCount === 0) {
    return { averageDaily: 0, warnings };
  }

  const rawAvg = (sum / validCount) * safeMultiplier;
  const averageDaily = Math.round(rawAvg * 100) / 100;
  return { averageDaily, warnings };
}

/**
 * Calculates days of stock remaining.
 * Returns null when daily consumption is 0 and positive stock is available (no active depletion).
 */
export function calculateDaysRemaining(
  netAvailableStock: number,
  averageDailyConsumption: number,
): number | null {
  if (!Number.isFinite(netAvailableStock) || netAvailableStock <= 0) {
    return 0;
  }
  if (!Number.isFinite(averageDailyConsumption) || averageDailyConsumption <= 0) {
    return null;
  }
  return Math.round((netAvailableStock / averageDailyConsumption) * 10) / 10;
}

/**
 * Classifies stockout risk level using configurable day thresholds.
 */
export function classifyStockoutRisk(
  netAvailableStock: number,
  daysRemaining: number | null,
  thresholds: StockoutThresholds = DEFAULT_STOCKOUT_THRESHOLDS,
): RiskLevel {
  if (!Number.isFinite(netAvailableStock) || netAvailableStock <= 0) {
    return "critical";
  }
  if (daysRemaining === null) {
    return "healthy";
  }
  if (daysRemaining <= thresholds.criticalDays) {
    return "critical";
  }
  if (daysRemaining <= thresholds.highDays) {
    return "high";
  }
  if (daysRemaining <= thresholds.moderateDays) {
    return "moderate";
  }
  return "healthy";
}

export interface TrajectoryResult {
  points30d: ForecastPoint[];
  projected7dStock: number;
  projected14dStock: number;
  projected30dStock: number;
  predictedStockoutDate: string | null;
}

/**
 * Projects daily inventory trajectory over a 30-day window, accounting for confirmed incoming stock.
 */
export function projectStockTrajectory(params: {
  netAvailableStock: number;
  averageDailyConsumption: number;
  reorderLevel: number;
  safetyStock: number;
  confirmedIncomingStock: number;
  incomingEtaDays: number | null;
  referenceDate?: string;
}): TrajectoryResult {
  const {
    netAvailableStock,
    averageDailyConsumption,
    reorderLevel,
    safetyStock,
    confirmedIncomingStock,
    incomingEtaDays,
    referenceDate = REFERENCE_DATE,
  } = params;

  const safeNet = Number.isFinite(netAvailableStock) ? Math.max(0, netAvailableStock) : 0;
  const safeDaily =
    Number.isFinite(averageDailyConsumption) && averageDailyConsumption >= 0
      ? averageDailyConsumption
      : 0;
  const safeIncoming =
    Number.isFinite(confirmedIncomingStock) && confirmedIncomingStock > 0
      ? confirmedIncomingStock
      : 0;

  const points30d: ForecastPoint[] = [];
  let runningWithIncoming = safeNet;
  let runningBaseline = safeNet;
  let firstStockoutDay: number | null = safeNet <= 0 ? 0 : null;

  for (let day = 0; day <= 30; day++) {
    let incomingArrived = 0;
    if (day > 0) {
      if (incomingEtaDays !== null && day === Math.round(incomingEtaDays) && safeIncoming > 0) {
        incomingArrived = safeIncoming;
        runningWithIncoming += incomingArrived;
      }
      runningWithIncoming = Math.max(0, runningWithIncoming - safeDaily);
      runningBaseline = Math.max(0, runningBaseline - safeDaily);
    }

    if (firstStockoutDay === null && runningWithIncoming <= 0 && safeDaily > 0) {
      firstStockoutDay = day;
    }

    points30d.push({
      day,
      date: addDaysIso(referenceDate, day),
      projectedStock: Math.round(runningWithIncoming),
      baselineNoIncomingStock: Math.round(runningBaseline),
      reorderLevel,
      safetyStock,
      incomingArrived,
    });
  }

  let predictedStockoutDate: string | null = null;
  if (firstStockoutDay !== null) {
    predictedStockoutDate = addDaysIso(referenceDate, firstStockoutDay);
  } else if (safeDaily > 0) {
    // Stock lasts beyond 30 days without hitting 0 in the window
    const daysTotal = Math.ceil((safeNet + (incomingEtaDays !== null ? safeIncoming : 0)) / safeDaily);
    predictedStockoutDate = addDaysIso(referenceDate, daysTotal);
  }

  return {
    points30d,
    projected7dStock: points30d[7]?.projectedStock ?? 0,
    projected14dStock: points30d[14]?.projectedStock ?? 0,
    projected30dStock: points30d[30]?.projectedStock ?? 0,
    predictedStockoutDate,
  };
}

/**
 * Produces a complete StockoutAssessment for a single (facility, medicine) pair.
 */
export function assessFacilityMedicineStock(params: {
  facility: Facility;
  medicine: Medicine;
  config: FacilityMedicineConfig;
  totalBatchStock: number;
  expiredStock: number;
  usableStock: number;
  earliestExpiryDate: string | null;
  daysUntilEarliestExpiry: number | null;
  consumptionHistory: ConsumptionDay[];
  demandMultiplier?: number;
  incomingDelayDays?: number;
  dailyConsumptionOverride?: number;
  precomputedDailyAverage?: number;
  stockDelta?: number;
  referenceDate?: string;
  thresholds?: StockoutThresholds;
}): StockoutAssessment {
  const {
    facility,
    medicine,
    config,
    totalBatchStock,
    expiredStock,
    usableStock,
    earliestExpiryDate,
    daysUntilEarliestExpiry,
    consumptionHistory,
    demandMultiplier = 1,
    incomingDelayDays = 0,
    dailyConsumptionOverride,
    precomputedDailyAverage,
    stockDelta = 0,
    referenceDate = REFERENCE_DATE,
    thresholds = DEFAULT_STOCKOUT_THRESHOLDS,
  } = params;

  const adjustedUsableStock = Math.max(0, usableStock + stockDelta);
  const netResult = calculateNetAvailableStock(adjustedUsableStock, config.reservedStock);

  const avgResult =
    dailyConsumptionOverride !== undefined &&
    Number.isFinite(dailyConsumptionOverride) &&
    dailyConsumptionOverride >= 0
      ? {
          averageDaily: Math.round(dailyConsumptionOverride * 100) / 100,
          warnings: [] as string[],
        }
      : precomputedDailyAverage !== undefined
        ? { averageDaily: precomputedDailyAverage, warnings: [] as string[] }
        : calculateAverageDailyConsumption(consumptionHistory, demandMultiplier);

  const daysRemaining = calculateDaysRemaining(netResult.netAvailable, avgResult.averageDaily);
  const riskLevel = classifyStockoutRisk(netResult.netAvailable, daysRemaining, thresholds);

  const effectiveIncomingEta =
    config.incomingEtaDays !== null
      ? Math.max(1, config.incomingEtaDays + incomingDelayDays)
      : null;

  const trajectory = projectStockTrajectory({
    netAvailableStock: netResult.netAvailable,
    averageDailyConsumption: avgResult.averageDaily,
    reorderLevel: config.reorderLevel,
    safetyStock: config.safetyStock,
    confirmedIncomingStock: config.confirmedIncomingStock,
    incomingEtaDays: effectiveIncomingEta,
    referenceDate,
  });

  const warnings = [...netResult.warnings, ...avgResult.warnings];
  if (expiredStock > 0) {
    warnings.push(`${expiredStock} ${medicine.unit} in expired batch(es) excluded from usable stock.`);
  }

  return {
    facilityId: facility.id,
    facilityName: facility.name,
    medicineId: medicine.id,
    medicineName: medicine.name,
    category: medicine.category,
    unit: medicine.unit,
    totalBatchStock: Math.max(0, totalBatchStock + stockDelta),
    expiredStock,
    usableStock: adjustedUsableStock,
    reservedStock: config.reservedStock,
    netAvailableStock: netResult.netAvailable,
    safetyStock: config.safetyStock,
    reorderLevel: config.reorderLevel,
    maxStorageCapacity: config.maxStorageCapacity,
    confirmedIncomingStock: config.confirmedIncomingStock,
    incomingEtaDays: effectiveIncomingEta,
    averageDailyConsumption: avgResult.averageDaily,
    daysRemaining,
    predictedStockoutDate: trajectory.predictedStockoutDate,
    riskLevel,
    projected7dStock: trajectory.projected7dStock,
    projected14dStock: trajectory.projected14dStock,
    projected30dStock: trajectory.projected30dStock,
    forecast7d: trajectory.points30d.slice(0, 8),
    forecast14d: trajectory.points30d.slice(0, 15),
    forecast30d: trajectory.points30d,
    earliestExpiryDate,
    daysUntilEarliestExpiry,
    warnings,
  };
}

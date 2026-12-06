import { REFERENCE_DATE, addDaysIso } from "@/lib/utils/date";
import type {
  Medicine,
  ProcurementPriority,
  ProcurementRecommendation,
  StockoutAssessment,
} from "@/types/supply";

export interface ProcurementOptions {
  referenceDate?: string;
  planningHorizonDays?: number;
  supplierLeadTimeMultiplier?: number;
  supplierLeadTimeExtraDays?: number;
  approvedInboundByKey?: Record<string, number>;
  approvedOutboundByKey?: Record<string, number>;
}

const DEFAULT_PROCUREMENT_OPTIONS: Required<
  Omit<ProcurementOptions, "approvedInboundByKey" | "approvedOutboundByKey">
> = {
  referenceDate: REFERENCE_DATE,
  planningHorizonDays: 14,
  supplierLeadTimeMultiplier: 1,
  supplierLeadTimeExtraDays: 0,
};

const INT_FORMATTER = new Intl.NumberFormat("en-US");

/**
 * Generates deterministic procurement recommendations for facility-medicine pairs
 * where current net stock plus confirmed incoming stock cannot cover lead-time demand,
 * planning-horizon demand, and safety stock.
 */
export function generateProcurementRecommendations(params: {
  medicines: Medicine[];
  assessments: StockoutAssessment[];
  options?: ProcurementOptions;
}): ProcurementRecommendation[] {
  const { medicines, assessments, options } = params;
  const opts = {
    ...DEFAULT_PROCUREMENT_OPTIONS,
    ...options,
  };
  const approvedInbound = options?.approvedInboundByKey ?? {};
  const approvedOutbound = options?.approvedOutboundByKey ?? {};

  const medicineMap = new Map(medicines.map((m) => [m.id, m]));
  const recommendations: ProcurementRecommendation[] = [];

  for (const assessment of assessments) {
    const medicine = medicineMap.get(assessment.medicineId);
    if (!medicine) {
      continue;
    }

    // If consumption is zero, no active procurement is required unless below safety stock
    const effectiveLeadTimeDays = Math.max(
      1,
      Math.round(
        medicine.supplierLeadTimeDays * opts.supplierLeadTimeMultiplier +
          opts.supplierLeadTimeExtraDays,
      ),
    );

    const totalCoverWindowDays = effectiveLeadTimeDays + opts.planningHorizonDays;
    const forecastDemandDuringWindow = Math.ceil(
      assessment.averageDailyConsumption * totalCoverWindowDays,
    );

    const key = `${assessment.facilityId}::${assessment.medicineId}`;
    const inboundTransferUnits = approvedInbound[key] ?? 0;
    const outboundTransferUnits = approvedOutbound[key] ?? 0;

    const effectiveNetStock = Math.max(
      0,
      assessment.netAvailableStock + inboundTransferUnits - outboundTransferUnits,
    );

    const rawShortfall = Math.ceil(
      forecastDemandDuringWindow +
        assessment.safetyStock -
        effectiveNetStock -
        assessment.confirmedIncomingStock,
    );

    if (rawShortfall <= 0) {
      continue;
    }

    const suggestedOrderQuantity = Math.max(medicine.minOrderQuantity, rawShortfall);
    const estimatedCostUsd =
      Math.round(suggestedOrderQuantity * medicine.unitCostUsd * 100) / 100;

    // Effective days of stock after considering approved transfers
    const effectiveDaysLeft =
      assessment.averageDailyConsumption > 0
        ? effectiveNetStock / assessment.averageDailyConsumption
        : null;

    let daysUntilOrderDeadline = 0;
    if (effectiveDaysLeft !== null) {
      // Trigger order so delivery arrives before hitting safety stock / stockout
      daysUntilOrderDeadline = Math.max(
        0,
        Math.floor(effectiveDaysLeft - effectiveLeadTimeDays),
      );
    }

    const recommendedOrderDate = addDaysIso(opts.referenceDate, daysUntilOrderDeadline);

    let priority: ProcurementPriority = "low";
    if (effectiveDaysLeft !== null && effectiveDaysLeft <= effectiveLeadTimeDays) {
      priority = "critical";
    } else if (daysUntilOrderDeadline <= 3 || assessment.riskLevel === "high") {
      priority = "high";
    } else if (daysUntilOrderDeadline <= 7 || assessment.riskLevel === "moderate") {
      priority = "medium";
    }

    const explanation =
      `Order ${INT_FORMATTER.format(suggestedOrderQuantity)} ${medicine.unit} of ${medicine.name} for ${assessment.facilityName}. ` +
      `Net stock (${INT_FORMATTER.format(effectiveNetStock)}) + confirmed incoming (${INT_FORMATTER.format(assessment.confirmedIncomingStock)}) ` +
      `falls ${INT_FORMATTER.format(rawShortfall)} ${medicine.unit} short of ${totalCoverWindowDays}-day demand (${INT_FORMATTER.format(forecastDemandDuringWindow)}) + safety stock (${INT_FORMATTER.format(assessment.safetyStock)})` +
      `${suggestedOrderQuantity > rawShortfall ? ` (raised to MOQ of ${INT_FORMATTER.format(medicine.minOrderQuantity)})` : ""}. ` +
      `Supplier lead time is ${effectiveLeadTimeDays} days.`;

    recommendations.push({
      id: `PO-${assessment.medicineId}-${assessment.facilityId}`,
      medicineId: assessment.medicineId,
      medicineName: assessment.medicineName,
      category: assessment.category,
      unit: assessment.unit,
      facilityId: assessment.facilityId,
      facilityName: assessment.facilityName,
      currentUsableStock: assessment.usableStock,
      reservedStock: assessment.reservedStock,
      netAvailableStock: effectiveNetStock,
      confirmedIncomingStock: assessment.confirmedIncomingStock,
      averageDailyConsumption: assessment.averageDailyConsumption,
      effectiveLeadTimeDays,
      planningHorizonDays: opts.planningHorizonDays,
      forecastDemandDuringWindow,
      safetyStock: assessment.safetyStock,
      rawShortfall,
      minOrderQuantity: medicine.minOrderQuantity,
      suggestedOrderQuantity,
      estimatedCostUsd,
      recommendedOrderDate,
      daysUntilOrderDeadline,
      priority,
      explanation,
    });
  }

  const priorityRank: Record<ProcurementPriority, number> = {
    critical: 0,
    high: 1,
    medium: 2,
    low: 3,
  };

  recommendations.sort((a, b) => {
    if (priorityRank[a.priority] !== priorityRank[b.priority]) {
      return priorityRank[a.priority] - priorityRank[b.priority];
    }
    return a.daysUntilOrderDeadline - b.daysUntilOrderDeadline;
  });

  return recommendations;
}

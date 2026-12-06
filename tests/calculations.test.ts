import { describe, expect, it } from "vitest";
import {
  analyzeFacilityMedicineExpiry,
  calculateDaysUntilExpiry,
  sortBatchesFEFO,
} from "@/lib/calculations/expiry";
import { generateProcurementRecommendations } from "@/lib/calculations/procurement";
import {
  computeRecipientShortfall,
  generateRedistributionProposals,
} from "@/lib/calculations/redistribution";
import {
  assessFacilityMedicineStock,
  calculateAverageDailyConsumption,
  calculateDaysRemaining,
  calculateNetAvailableStock,
  classifyStockoutRisk,
  projectStockTrajectory,
} from "@/lib/calculations/stockout";
import { getScenarioDefinition } from "@/lib/data/scenarios";
import { computeSupplySnapshot } from "@/lib/services/supplyEngine";
import { escapeCsvCell } from "@/lib/utils/csv";
import { addDaysIso, diffDaysUtc, parseIsoDateUtc } from "@/lib/utils/date";
import type { BatchRecord, Facility, Medicine, StockoutAssessment } from "@/types/supply";

const TEST_REF_DATE = "2026-12-06";

const FACILITY_A: Facility = {
  id: "fac-a",
  name: "Facility A",
  shortName: "FA",
  type: "Community Health Centre",
  location: "North",
  totalBedCapacity: 50,
  transitLeadTimeDays: { "fac-a": 0, "fac-b": 1, "fac-c": 6 },
};

const FACILITY_B: Facility = {
  id: "fac-b",
  name: "Facility B",
  shortName: "FB",
  type: "Tertiary Hospital",
  location: "Central",
  totalBedCapacity: 300,
  transitLeadTimeDays: { "fac-a": 1, "fac-b": 0, "fac-c": 5 },
};

const FACILITY_C: Facility = {
  id: "fac-c",
  name: "Facility C",
  shortName: "FC",
  type: "District Medical Centre",
  location: "South",
  totalBedCapacity: 120,
  transitLeadTimeDays: { "fac-a": 6, "fac-b": 5, "fac-c": 0 },
};

const TEST_MEDICINE: Medicine = {
  id: "MED-X",
  name: "Medicine X",
  genericName: "Generic X",
  category: "Analgesic",
  unit: "tablets",
  unitCostUsd: 0.5,
  supplierLeadTimeDays: 5,
  minOrderQuantity: 100,
  criticality: "Essential",
  coldChainRequired: false,
};

function makeAssessment(overrides: Partial<StockoutAssessment>): StockoutAssessment {
  return {
    facilityId: "fac-a",
    facilityName: "Facility A",
    medicineId: "MED-X",
    medicineName: "Medicine X",
    category: "Analgesic",
    unit: "tablets",
    totalBatchStock: 100,
    expiredStock: 0,
    usableStock: 100,
    reservedStock: 0,
    netAvailableStock: 100,
    safetyStock: 20,
    reorderLevel: 40,
    maxStorageCapacity: 500,
    confirmedIncomingStock: 0,
    incomingEtaDays: null,
    averageDailyConsumption: 10,
    daysRemaining: 10,
    predictedStockoutDate: "2026-12-16",
    riskLevel: "moderate",
    projected7dStock: 30,
    projected14dStock: 0,
    projected30dStock: 0,
    forecast7d: [],
    forecast14d: [],
    forecast30d: [],
    earliestExpiryDate: "2027-06-01",
    daysUntilEarliestExpiry: 177,
    warnings: [],
    ...overrides,
  };
}

describe("Date, CSV, and Scenario Utilities", () => {
  it("parses valid ISO dates and rejects invalid calendar dates", () => {
    expect(parseIsoDateUtc("2026-12-06")).not.toBeNull();
    expect(parseIsoDateUtc("2026-02-30")).toBeNull();
    expect(parseIsoDateUtc("not-a-date")).toBeNull();
    expect(diffDaysUtc("2026-12-10", "2026-12-06")).toBe(4);
    expect(diffDaysUtc("invalid", "2026-12-06")).toBe(0);
    expect(addDaysIso("2026-12-06", 5)).toBe("2026-12-11");
    expect(addDaysIso("invalid", 5)).toBe("invalid");
  });

  it("escapes CSV cells with commas, quotes, newlines, and null values", () => {
    expect(escapeCsvCell(null)).toBe("");
    expect(escapeCsvCell("plain")).toBe("plain");
    expect(escapeCsvCell('a, "b"')).toBe('"a, ""b"""');
    expect(escapeCsvCell("line1\nline2")).toBe('"line1\nline2"');
  });

  it("resolves unknown scenario IDs back to normal baseline", () => {
    expect(getScenarioDefinition("unknown-id").id).toBe("normal");
    expect(getScenarioDefinition(null).id).toBe("normal");
  });
});

describe("Stockout Calculation Engine", () => {
  it("subtracts reserved stock and clamps negative or invalid inventory safely", () => {
    expect(calculateNetAvailableStock(120, 20)).toEqual({
      netAvailable: 100,
      warnings: [],
    });

    const overReserved = calculateNetAvailableStock(50, 80);
    expect(overReserved.netAvailable).toBe(0);
    expect(overReserved.warnings.length).toBeGreaterThan(0);

    const negative = calculateNetAvailableStock(-10, -5);
    expect(negative.netAvailable).toBe(0);
    expect(negative.warnings.length).toBe(2);
  });

  it("handles zero consumption, empty history, and invalid consumption values", () => {
    const empty = calculateAverageDailyConsumption([]);
    expect(empty.averageDaily).toBe(0);
    expect(empty.warnings.length).toBe(1);

    const allInvalid = calculateAverageDailyConsumption([
      { date: "2026-12-01", unitsConsumed: -1 },
    ]);
    expect(allInvalid.averageDaily).toBe(0);

    const mixed = calculateAverageDailyConsumption(
      [
        { date: "2026-12-01", unitsConsumed: 10 },
        { date: "2026-12-02", unitsConsumed: -5 },
        { date: "2026-12-03", unitsConsumed: Number.NaN },
        { date: "2026-12-04", unitsConsumed: 20 },
      ],
      1.5,
    );
    expect(mixed.averageDaily).toBe(22.5);
    expect(mixed.warnings[0]).toContain("2 invalid");
  });

  it("computes days remaining and respects risk category boundaries", () => {
    expect(calculateDaysRemaining(0, 5)).toBe(0);
    expect(calculateDaysRemaining(50, 0)).toBeNull();
    expect(calculateDaysRemaining(25, 10)).toBe(2.5);

    expect(classifyStockoutRisk(0, 0)).toBe("critical");
    expect(classifyStockoutRisk(50, null)).toBe("healthy");
    expect(classifyStockoutRisk(30, 3)).toBe("critical");
    expect(classifyStockoutRisk(31, 3.1)).toBe("high");
    expect(classifyStockoutRisk(70, 7)).toBe("high");
    expect(classifyStockoutRisk(71, 7.1)).toBe("moderate");
    expect(classifyStockoutRisk(140, 14)).toBe("moderate");
    expect(classifyStockoutRisk(141, 14.1)).toBe("healthy");
  });

  it("projects 30-day stock depletion including incoming deliveries and overrides", () => {
    const trajectory = projectStockTrajectory({
      netAvailableStock: 50,
      averageDailyConsumption: 10,
      reorderLevel: 40,
      safetyStock: 20,
      confirmedIncomingStock: 60,
      incomingEtaDays: 3,
      referenceDate: TEST_REF_DATE,
    });

    expect(trajectory.points30d).toHaveLength(31);
    expect(trajectory.points30d[3].incomingArrived).toBe(60);
    expect(trajectory.points30d[3].projectedStock).toBe(80);
    expect(trajectory.projected7dStock).toBe(40);
    expect(trajectory.predictedStockoutDate).toBe("2026-12-17");

    const assessed = assessFacilityMedicineStock({
      facility: FACILITY_A,
      medicine: TEST_MEDICINE,
      config: {
        facilityId: "fac-a",
        medicineId: "MED-X",
        reservedStock: 10,
        safetyStock: 20,
        reorderLevel: 40,
        maxStorageCapacity: 300,
        confirmedIncomingStock: 50,
        incomingEtaDays: 4,
      },
      totalBatchStock: 110,
      expiredStock: 10,
      usableStock: 100,
      earliestExpiryDate: "2027-02-01",
      daysUntilEarliestExpiry: 57,
      consumptionHistory: [],
      dailyConsumptionOverride: 15,
      stockDelta: 20,
      referenceDate: TEST_REF_DATE,
    });
    expect(assessed.averageDailyConsumption).toBe(15);
    expect(assessed.usableStock).toBe(120);
    expect(assessed.warnings.some((w) => w.includes("expired batch"))).toBe(true);
  });
});

describe("Expiry & FEFO Intelligence Engine", () => {
  it("sorts usable batches in FEFO order and isolates expired or zero-qty batches", () => {
    const batches: BatchRecord[] = [
      {
        batchId: "B-ZERO",
        medicineId: "MED-X",
        facilityId: "fac-b",
        quantity: 0,
        manufacturingDate: "2026-01-01",
        expiryDate: "2027-01-01",
      },
      {
        batchId: "B-LATE",
        medicineId: "MED-X",
        facilityId: "fac-b",
        quantity: 100,
        manufacturingDate: "2026-01-01",
        expiryDate: "2027-02-01",
      },
      {
        batchId: "B-EXPIRED",
        medicineId: "MED-X",
        facilityId: "fac-b",
        quantity: 25,
        manufacturingDate: "2024-01-01",
        expiryDate: "2026-12-06",
      },
      {
        batchId: "B-SOON",
        medicineId: "MED-X",
        facilityId: "fac-b",
        quantity: 60,
        manufacturingDate: "2025-11-01",
        expiryDate: "2026-12-20",
      },
    ];

    expect(calculateDaysUntilExpiry("2026-12-06", TEST_REF_DATE)).toBe(0);
    const sorted = sortBatchesFEFO(batches, TEST_REF_DATE);
    expect(sorted.expired.map((b) => b.batchId)).toEqual(["B-EXPIRED"]);
    expect(sorted.usableFefo.map((b) => b.batchId)).toEqual(["B-SOON", "B-LATE"]);
  });

  it("distinguishes consumed-before-expiry batches from actual potential wastage", () => {
    const batches: BatchRecord[] = [
      {
        batchId: "B-1",
        medicineId: "MED-X",
        facilityId: "fac-b",
        quantity: 150,
        manufacturingDate: "2025-06-01",
        expiryDate: "2026-12-26",
      },
      {
        batchId: "B-2",
        medicineId: "MED-X",
        facilityId: "fac-b",
        quantity: 200,
        manufacturingDate: "2026-06-01",
        expiryDate: "2027-06-01",
      },
    ];

    const summary = analyzeFacilityMedicineExpiry({
      facility: FACILITY_B,
      medicine: TEST_MEDICINE,
      batches,
      averageDailyConsumption: 5,
      referenceDate: TEST_REF_DATE,
    });

    expect(summary.expiringWithin30DaysQuantity).toBe(150);
    expect(summary.estimatedWastageQuantity).toBe(50);
    expect(summary.batches[0].estimatedUsedBeforeExpiry).toBe(100);
    expect(summary.batches[0].status).toBe("wastage-risk");

    const consumedSummary = analyzeFacilityMedicineExpiry({
      facility: FACILITY_B,
      medicine: TEST_MEDICINE,
      batches: [batches[0]],
      averageDailyConsumption: 10,
      referenceDate: TEST_REF_DATE,
    });
    expect(consumedSummary.estimatedWastageQuantity).toBe(0);
    expect(consumedSummary.batches[0].status).toBe("expiring-soon-consumed");
  });
});

describe("Redistribution Engine", () => {
  it("computes bridge shortfall before incoming ETA and excludes expired-in-transit batches", () => {
    const recipientWithLateIncoming = makeAssessment({
      facilityId: "fac-a",
      facilityName: "Facility A",
      usableStock: 10,
      netAvailableStock: 10,
      safetyStock: 20,
      confirmedIncomingStock: 200,
      incomingEtaDays: 6,
      averageDailyConsumption: 10,
      daysRemaining: 1,
      riskLevel: "critical",
    });

    // Bridge demand for 6 days = 60 - 10 + 10 = 60
    expect(computeRecipientShortfall(recipientWithLateIncoming, 14)).toBe(60);

    const donor = makeAssessment({
      facilityId: "fac-b",
      facilityName: "Facility B",
      usableStock: 200,
      netAvailableStock: 200,
      safetyStock: 20,
      averageDailyConsumption: 3,
      daysRemaining: 66.7,
      riskLevel: "healthy",
    });

    const batches: BatchRecord[] = [
      {
        batchId: "B-EXP-TRANSIT",
        medicineId: "MED-X",
        facilityId: "fac-b",
        quantity: 50,
        manufacturingDate: "2025-01-01",
        expiryDate: "2026-12-08", // only 2 days left <= transit(1) + minShelfLife(3)
      },
      {
        batchId: "B-GOOD",
        medicineId: "MED-X",
        facilityId: "fac-b",
        quantity: 150,
        manufacturingDate: "2026-01-01",
        expiryDate: "2027-04-01",
      },
    ];

    const proposals = generateRedistributionProposals({
      facilities: [FACILITY_A, FACILITY_B],
      medicines: [TEST_MEDICINE],
      assessments: [recipientWithLateIncoming, donor],
      batches,
      expirySummaries: [],
      options: { referenceDate: TEST_REF_DATE },
    });

    expect(proposals).toHaveLength(1);
    expect(proposals[0].batchIdsUsed).toEqual(["B-GOOD"]);
    expect(proposals[0].batchIdsUsed).not.toContain("B-EXP-TRANSIT");
    expect(proposals[0].donorStockAfter).toBeGreaterThanOrEqual(donor.safetyStock);
  });

  it("blocks transfers when recipient capacity, transit deadline, or batch usage fails", () => {
    const fullRecipient = makeAssessment({
      facilityId: "fac-a",
      facilityName: "Facility A",
      usableStock: 98,
      netAvailableStock: 5,
      reservedStock: 93,
      maxStorageCapacity: 100,
      averageDailyConsumption: 2,
      daysRemaining: 2.5,
      riskLevel: "critical",
    });

    const slowTransitRecipient = makeAssessment({
      facilityId: "fac-c",
      facilityName: "Facility C",
      usableStock: 10,
      netAvailableStock: 10,
      safetyStock: 20,
      averageDailyConsumption: 5,
      daysRemaining: 2, // 5-day transit from fac-b > 2 + 1
      riskLevel: "critical",
    });

    const donor = makeAssessment({
      facilityId: "fac-b",
      facilityName: "Facility B",
      usableStock: 150,
      netAvailableStock: 150,
      safetyStock: 20,
      averageDailyConsumption: 3,
      daysRemaining: 50,
      riskLevel: "healthy",
    });

    const proposals = generateRedistributionProposals({
      facilities: [FACILITY_A, FACILITY_B, FACILITY_C],
      medicines: [TEST_MEDICINE],
      assessments: [fullRecipient, slowTransitRecipient, donor],
      batches: [
        {
          batchId: "B-GOOD",
          medicineId: "MED-X",
          facilityId: "fac-b",
          quantity: 150,
          manufacturingDate: "2026-01-01",
          expiryDate: "2027-05-01",
        },
      ],
      expirySummaries: [],
      options: { referenceDate: TEST_REF_DATE },
    });

    expect(proposals).toHaveLength(0);
  });
});

describe("Procurement Engine & Scenarios", () => {
  it("calculates procurement with MOQ, incoming stock, and approved transfers", () => {
    const assessment = makeAssessment({
      netAvailableStock: 30,
      safetyStock: 25,
      confirmedIncomingStock: 20,
      averageDailyConsumption: 10,
      daysRemaining: 3,
      riskLevel: "critical",
    });

    const orders = generateProcurementRecommendations({
      medicines: [TEST_MEDICINE],
      assessments: [assessment],
      options: { referenceDate: TEST_REF_DATE },
    });

    expect(orders).toHaveLength(1);
    expect(orders[0].rawShortfall).toBe(165);
    expect(orders[0].suggestedOrderQuantity).toBe(165);
    expect(orders[0].priority).toBe("critical");

    const ordersAfterTransfer = generateProcurementRecommendations({
      medicines: [TEST_MEDICINE],
      assessments: [assessment],
      options: {
        referenceDate: TEST_REF_DATE,
        approvedInboundByKey: { "fac-a::MED-X": 100 },
      },
    });

    expect(ordersAfterTransfer[0].rawShortfall).toBe(65);
    expect(ordersAfterTransfer[0].suggestedOrderQuantity).toBe(100);
  });

  it("recalculates risks and orders across scenarios, overrides, and approved transfers", () => {
    const normal = computeSupplySnapshot({ scenarioId: "normal" });
    const surge = computeSupplySnapshot({ scenarioId: "demand-surge" });
    const delay = computeSupplySnapshot({ scenarioId: "supplier-delay" });

    expect(surge.effectiveDemandMultiplier).toBeGreaterThan(normal.effectiveDemandMultiplier);
    expect(surge.kpis.criticalStockoutCount).toBeGreaterThanOrEqual(
      normal.kpis.criticalStockoutCount,
    );
    expect(delay.procurementRecommendations.length).toBeGreaterThanOrEqual(
      normal.procurementRecommendations.length,
    );

    const firstProposal = normal.redistributionProposals[0];
    expect(firstProposal).toBeDefined();

    const afterApproval = computeSupplySnapshot({
      scenarioId: "normal",
      overrides: {
        approvedTransferIds: [firstProposal.id],
        facilityMedicineOverrides: {
          "fac-city-general::MED-007": { dailyConsumptionOverride: 5 },
        },
      },
    });

    const recipientAfter = afterApproval.stockoutAssessments.find(
      (a) =>
        a.facilityId === firstProposal.destinationFacilityId &&
        a.medicineId === firstProposal.medicineId,
    );
    const recipientBefore = normal.stockoutAssessments.find(
      (a) =>
        a.facilityId === firstProposal.destinationFacilityId &&
        a.medicineId === firstProposal.medicineId,
    );

    expect(recipientAfter?.netAvailableStock).toBe(
      (recipientBefore?.netAvailableStock ?? 0) + firstProposal.recommendedQuantity,
    );

    const afterRejection = computeSupplySnapshot({
      scenarioId: "normal",
      overrides: { rejectedTransferIds: [firstProposal.id] },
    });
    expect(afterRejection.kpis.suggestedTransfersCount).toBe(
      normal.kpis.suggestedTransfersCount - 1,
    );
  });
});

describe("Date/Formatting Cache & Multi-Facility Redistribution Edge Cases", () => {
  it("handles leap years, month/year boundaries, cache eviction, and cache hits accurately", () => {
    expect(parseIsoDateUtc("2024-02-29")).not.toBeNull();
    expect(parseIsoDateUtc("2025-02-29")).toBeNull();
    expect(addDaysIso("2024-02-28", 1)).toBe("2024-02-29");
    expect(addDaysIso("2026-02-28", 1)).toBe("2026-03-01");
    expect(addDaysIso("2026-12-30", 5)).toBe("2027-01-04");
    expect(addDaysIso("2026-03-01", -1)).toBe("2026-02-28");
    expect(addDaysIso("2026-12-06", Number.NaN)).toBe("2026-12-06");
    expect(diffDaysUtc("2027-01-04", "2026-12-30")).toBe(5);

    // Exceed 512-entry cache limit and verify eviction + repeated cache hit accuracy
    for (let i = 0; i < 600; i++) {
      const d = addDaysIso("2025-01-01", i);
      expect(parseIsoDateUtc(d)).not.toBeNull();
    }
    expect(addDaysIso("2024-02-28", 1)).toBe("2024-02-29");
    expect(addDaysIso("2024-02-28", 1)).toBe("2024-02-29");
  });

  it("formats large, zero, and clamped negative quantities accurately in procurement", () => {
    const largeAssessment = makeAssessment({
      usableStock: -50,
      netAvailableStock: 0,
      confirmedIncomingStock: 0,
      safetyStock: 500_000,
      averageDailyConsumption: 50_000_000,
      daysRemaining: 0,
      riskLevel: "critical",
    });

    const orders = generateProcurementRecommendations({
      medicines: [TEST_MEDICINE],
      assessments: [largeAssessment],
      options: { referenceDate: TEST_REF_DATE },
    });

    expect(orders).toHaveLength(1);
    expect(orders[0].suggestedOrderQuantity).toBe(950_500_000);
    expect(orders[0].explanation).toContain("950,500,000");
    expect(orders[0].explanation).toContain("Net stock (0) + confirmed incoming (0)");
  });

  it("enforces medicine compatibility, shared donor depletion, and no-donor/no-receiver states", () => {
    const medY: Medicine = { ...TEST_MEDICINE, id: "MED-Y", name: "Medicine Y" };
    const facA: Facility = {
      ...FACILITY_A,
      transitLeadTimeDays: { "fac-a": 0, "fac-b": 1, "fac-c": 1 },
    };
    const facB: Facility = {
      ...FACILITY_B,
      transitLeadTimeDays: { "fac-a": 1, "fac-b": 0, "fac-c": 1 },
    };
    const facC: Facility = {
      ...FACILITY_C,
      transitLeadTimeDays: { "fac-a": 1, "fac-b": 1, "fac-c": 0 },
    };

    // Two recipients for MED-X sharing one donor (fac-b); fac-a is healthy for MED-Y only
    const assessments: StockoutAssessment[] = [
      makeAssessment({
        facilityId: "fac-a",
        facilityName: "Facility A",
        medicineId: "MED-X",
        usableStock: 10,
        netAvailableStock: 10,
        safetyStock: 30,
        averageDailyConsumption: 5,
        daysRemaining: 2,
        riskLevel: "critical",
      }),
      makeAssessment({
        facilityId: "fac-c",
        facilityName: "Facility C",
        medicineId: "MED-X",
        usableStock: 15,
        netAvailableStock: 15,
        safetyStock: 30,
        averageDailyConsumption: 5,
        daysRemaining: 3,
        riskLevel: "critical",
      }),
      makeAssessment({
        facilityId: "fac-b",
        facilityName: "Facility B",
        medicineId: "MED-X",
        usableStock: 120,
        netAvailableStock: 120,
        safetyStock: 20,
        averageDailyConsumption: 4, // retain floor = 20 + 28 = 48 -> surplus = 72
        daysRemaining: 30,
        riskLevel: "healthy",
      }),
      // MED-Y has surplus at fac-a but NO eligible receiver (fac-b is healthy; fac-c has no MED-Y line)
      makeAssessment({
        facilityId: "fac-a",
        facilityName: "Facility A",
        medicineId: "MED-Y",
        medicineName: "Medicine Y",
        usableStock: 500,
        netAvailableStock: 500,
        safetyStock: 20,
        averageDailyConsumption: 5,
        daysRemaining: 100,
        riskLevel: "healthy",
      }),
      makeAssessment({
        facilityId: "fac-b",
        facilityName: "Facility B",
        medicineId: "MED-Y",
        medicineName: "Medicine Y",
        usableStock: 300,
        netAvailableStock: 300,
        safetyStock: 20,
        averageDailyConsumption: 5,
        daysRemaining: 60,
        riskLevel: "healthy",
      }),
    ];

    const batches: BatchRecord[] = [
      {
        batchId: "BX-1",
        medicineId: "MED-X",
        facilityId: "fac-b",
        quantity: 120,
        manufacturingDate: "2026-01-01",
        expiryDate: "2027-06-01",
      },
      {
        batchId: "BY-1",
        medicineId: "MED-Y",
        facilityId: "fac-a",
        quantity: 500,
        manufacturingDate: "2026-01-01",
        expiryDate: "2027-06-01",
      },
    ];

    const proposals = generateRedistributionProposals({
      facilities: [facA, facB, facC],
      medicines: [TEST_MEDICINE, medY],
      assessments,
      batches,
      expirySummaries: [],
      options: { referenceDate: TEST_REF_DATE },
    });

    // Only MED-X transfers; total transferred from fac-b cannot exceed its 72-unit surplus
    expect(proposals.every((p) => p.medicineId === "MED-X")).toBe(true);
    const totalFromB = proposals.reduce((s, p) => s + p.recommendedQuantity, 0);
    expect(totalFromB).toBeLessThanOrEqual(72);

    // No eligible donor case (all critical)
    const noDonorProposals = generateRedistributionProposals({
      facilities: [facA, facB],
      medicines: [TEST_MEDICINE],
      assessments: [assessments[0]],
      batches,
      expirySummaries: [],
      options: { referenceDate: TEST_REF_DATE },
    });
    expect(noDonorProposals).toHaveLength(0);
  });
});

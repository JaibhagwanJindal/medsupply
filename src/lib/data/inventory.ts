import type { BatchRecord, FacilityMedicineConfig } from "@/types/supply";

/**
 * Simulated batch-level inventory records anchored to reference date 2026-12-06.
 * Multiple batches per medicine enable FEFO (First Expiry, First Out) tracking.
 */
export const SIMULATED_BATCHES: BatchRecord[] = [
  // MED-001: Paracetamol 500mg
  // CGH: surplus (9200 usable, daily ~180)
  {
    batchId: "BATCH-PAR-CGH-01",
    medicineId: "MED-001",
    facilityId: "fac-city-general",
    quantity: 2800,
    manufacturingDate: "2025-07-01",
    expiryDate: "2026-12-26", // 20 days
  },
  {
    batchId: "BATCH-PAR-CGH-02",
    medicineId: "MED-001",
    facilityId: "fac-city-general",
    quantity: 6400,
    manufacturingDate: "2026-04-15",
    expiryDate: "2027-08-15",
  },
  // CHCN: critical shortage (~2.2 days)
  {
    batchId: "BATCH-PAR-CHCN-01",
    medicineId: "MED-001",
    facilityId: "fac-chc-north",
    quantity: 260,
    manufacturingDate: "2026-01-10",
    expiryDate: "2027-03-10",
  },
  // DMCS: healthy moderate
  {
    batchId: "BATCH-PAR-DMCS-01",
    medicineId: "MED-001",
    facilityId: "fac-dmc-south",
    quantity: 1200,
    manufacturingDate: "2025-11-20",
    expiryDate: "2027-01-20",
  },
  {
    batchId: "BATCH-PAR-DMCS-02",
    medicineId: "MED-001",
    facilityId: "fac-dmc-south",
    quantity: 1700,
    manufacturingDate: "2026-05-10",
    expiryDate: "2027-09-10",
  },

  // MED-002: Amoxicillin 500mg
  // CGH: donor surplus with expiring batch (4800 total, 2400 expiring in 14 days; daily ~140 -> ~440 wastage risk if not redistributed)
  {
    batchId: "BATCH-AMX-CGH-01",
    medicineId: "MED-002",
    facilityId: "fac-city-general",
    quantity: 2400,
    manufacturingDate: "2025-06-15",
    expiryDate: "2026-12-20", // 14 days
  },
  {
    batchId: "BATCH-AMX-CGH-02",
    medicineId: "MED-002",
    facilityId: "fac-city-general",
    quantity: 2400,
    manufacturingDate: "2026-03-01",
    expiryDate: "2027-06-30",
  },
  // CHCN: healthy
  {
    batchId: "BATCH-AMX-CHCN-01",
    medicineId: "MED-002",
    facilityId: "fac-chc-north",
    quantity: 650,
    manufacturingDate: "2026-02-01",
    expiryDate: "2027-04-01",
  },
  {
    batchId: "BATCH-AMX-CHCN-02",
    medicineId: "MED-002",
    facilityId: "fac-chc-north",
    quantity: 650,
    manufacturingDate: "2026-06-01",
    expiryDate: "2027-10-01",
  },
  // DMCS: critical (~2.8 days)
  {
    batchId: "BATCH-AMX-DMCS-01",
    medicineId: "MED-002",
    facilityId: "fac-dmc-south",
    quantity: 380,
    manufacturingDate: "2026-01-20",
    expiryDate: "2027-02-20",
  },

  // MED-003: ORS Rehydration Salts
  // CGH: healthy
  {
    batchId: "BATCH-ORS-CGH-01",
    medicineId: "MED-003",
    facilityId: "fac-city-general",
    quantity: 950,
    manufacturingDate: "2025-10-01",
    expiryDate: "2027-02-01",
  },
  {
    batchId: "BATCH-ORS-CGH-02",
    medicineId: "MED-003",
    facilityId: "fac-city-general",
    quantity: 1450,
    manufacturingDate: "2026-04-01",
    expiryDate: "2027-11-01",
  },
  // CHCN: moderate risk (~8.5 days)
  {
    batchId: "BATCH-ORS-CHCN-01",
    medicineId: "MED-003",
    facilityId: "fac-chc-north",
    quantity: 580,
    manufacturingDate: "2026-02-15",
    expiryDate: "2027-05-15",
  },
  // DMCS: donor surplus with expiring batch (2400 expiring in 22 days; daily ~88 -> ~464 wastage risk)
  {
    batchId: "BATCH-ORS-DMCS-01",
    medicineId: "MED-003",
    facilityId: "fac-dmc-south",
    quantity: 2400,
    manufacturingDate: "2025-07-10",
    expiryDate: "2026-12-28", // 22 days
  },
  {
    batchId: "BATCH-ORS-DMCS-02",
    medicineId: "MED-003",
    facilityId: "fac-dmc-south",
    quantity: 1100,
    manufacturingDate: "2026-05-01",
    expiryDate: "2027-09-01",
  },

  // MED-004: Insulin Glargine 100 IU/mL
  // CGH: surplus
  {
    batchId: "BATCH-INS-CGH-01",
    medicineId: "MED-004",
    facilityId: "fac-city-general",
    quantity: 110,
    manufacturingDate: "2026-02-10",
    expiryDate: "2027-01-12", // 37 days
  },
  {
    batchId: "BATCH-INS-CGH-02",
    medicineId: "MED-004",
    facilityId: "fac-city-general",
    quantity: 190,
    manufacturingDate: "2026-06-10",
    expiryDate: "2027-07-10",
  },
  // CHCN: critical (~2.5 days)
  {
    batchId: "BATCH-INS-CHCN-01",
    medicineId: "MED-004",
    facilityId: "fac-chc-north",
    quantity: 22,
    manufacturingDate: "2026-04-20",
    expiryDate: "2027-03-20",
  },
  // DMCS: moderate (~9 days)
  {
    batchId: "BATCH-INS-DMCS-01",
    medicineId: "MED-004",
    facilityId: "fac-dmc-south",
    quantity: 85,
    manufacturingDate: "2026-03-15",
    expiryDate: "2027-02-15",
  },

  // MED-005: Salbutamol 100mcg Inhaler
  // CGH: moderate
  {
    batchId: "BATCH-SAL-CGH-01",
    medicineId: "MED-005",
    facilityId: "fac-city-general",
    quantity: 130,
    manufacturingDate: "2025-11-01",
    expiryDate: "2027-01-15",
  },
  {
    batchId: "BATCH-SAL-CGH-02",
    medicineId: "MED-005",
    facilityId: "fac-city-general",
    quantity: 160,
    manufacturingDate: "2026-05-01",
    expiryDate: "2027-08-01",
  },
  // CHCN: donor surplus
  {
    batchId: "BATCH-SAL-CHCN-01",
    medicineId: "MED-005",
    facilityId: "fac-chc-north",
    quantity: 100,
    manufacturingDate: "2025-12-01",
    expiryDate: "2026-12-30", // 24 days
  },
  {
    batchId: "BATCH-SAL-CHCN-02",
    medicineId: "MED-005",
    facilityId: "fac-chc-north",
    quantity: 145,
    manufacturingDate: "2026-06-01",
    expiryDate: "2027-10-01",
  },
  // DMCS: critical (~2.4 days)
  {
    batchId: "BATCH-SAL-DMCS-01",
    medicineId: "MED-005",
    facilityId: "fac-dmc-south",
    quantity: 38,
    manufacturingDate: "2026-02-10",
    expiryDate: "2027-04-10",
  },

  // MED-006: Cefixime 200mg (Network-wide tight stock -> procurement required)
  {
    batchId: "BATCH-CEF-CGH-01",
    medicineId: "MED-006",
    facilityId: "fac-city-general",
    quantity: 540,
    manufacturingDate: "2026-01-15",
    expiryDate: "2027-03-15",
  },
  {
    batchId: "BATCH-CEF-CHCN-01",
    medicineId: "MED-006",
    facilityId: "fac-chc-north",
    quantity: 220,
    manufacturingDate: "2026-02-15",
    expiryDate: "2027-04-15",
  },
  {
    batchId: "BATCH-CEF-DMCS-01",
    medicineId: "MED-006",
    facilityId: "fac-dmc-south",
    quantity: 480,
    manufacturingDate: "2026-03-01",
    expiryDate: "2027-05-01",
  },

  // MED-007: Amlodipine 5mg (Includes expired batch + partial wastage risk at DMCS)
  {
    batchId: "BATCH-AML-CGH-01",
    medicineId: "MED-007",
    facilityId: "fac-city-general",
    quantity: 1400,
    manufacturingDate: "2025-11-10",
    expiryDate: "2027-01-25",
  },
  {
    batchId: "BATCH-AML-CGH-02",
    medicineId: "MED-007",
    facilityId: "fac-city-general",
    quantity: 2600,
    manufacturingDate: "2026-05-10",
    expiryDate: "2027-11-10",
  },
  {
    batchId: "BATCH-AML-CHCN-01",
    medicineId: "MED-007",
    facilityId: "fac-chc-north",
    quantity: 1200,
    manufacturingDate: "2026-03-15",
    expiryDate: "2027-07-15",
  },
  {
    batchId: "BATCH-AML-DMCS-EXP",
    medicineId: "MED-007",
    facilityId: "fac-dmc-south",
    quantity: 120,
    manufacturingDate: "2024-11-28",
    expiryDate: "2026-11-28", // Already expired 8 days ago -> quarantine, never transfer!
  },
  {
    batchId: "BATCH-AML-DMCS-01",
    medicineId: "MED-007",
    facilityId: "fac-dmc-south",
    quantity: 1600,
    manufacturingDate: "2025-08-01",
    expiryDate: "2026-12-26", // 20 days; daily ~55 -> ~1100 used, ~500 wastage risk
  },
  {
    batchId: "BATCH-AML-DMCS-02",
    medicineId: "MED-007",
    facilityId: "fac-dmc-south",
    quantity: 1100,
    manufacturingDate: "2026-04-01",
    expiryDate: "2027-08-01",
  },

  // MED-008: Epinephrine 1mg/mL
  {
    batchId: "BATCH-EPI-CGH-01",
    medicineId: "MED-008",
    facilityId: "fac-city-general",
    quantity: 190,
    manufacturingDate: "2026-01-15",
    expiryDate: "2027-04-15",
  },
  {
    batchId: "BATCH-EPI-CHCN-01",
    medicineId: "MED-008",
    facilityId: "fac-chc-north",
    quantity: 15,
    manufacturingDate: "2026-03-01",
    expiryDate: "2027-05-01",
  },
  {
    batchId: "BATCH-EPI-DMCS-01",
    medicineId: "MED-008",
    facilityId: "fac-dmc-south",
    quantity: 120,
    manufacturingDate: "2025-11-20",
    expiryDate: "2027-01-10",
  },
  {
    batchId: "BATCH-EPI-DMCS-02",
    medicineId: "MED-008",
    facilityId: "fac-dmc-south",
    quantity: 160,
    manufacturingDate: "2026-05-20",
    expiryDate: "2027-10-20",
  },
];

export const SIMULATED_FACILITY_MEDICINE_CONFIGS: FacilityMedicineConfig[] = [
  // MED-001 Paracetamol
  {
    facilityId: "fac-city-general",
    medicineId: "MED-001",
    reservedStock: 600,
    safetyStock: 1800,
    reorderLevel: 3000,
    maxStorageCapacity: 12000,
    confirmedIncomingStock: 0,
    incomingEtaDays: null,
  },
  {
    facilityId: "fac-chc-north",
    medicineId: "MED-001",
    reservedStock: 40,
    safetyStock: 500,
    reorderLevel: 900,
    maxStorageCapacity: 2500,
    confirmedIncomingStock: 1000,
    incomingEtaDays: 6,
  },
  {
    facilityId: "fac-dmc-south",
    medicineId: "MED-001",
    reservedStock: 200,
    safetyStock: 900,
    reorderLevel: 1500,
    maxStorageCapacity: 5000,
    confirmedIncomingStock: 0,
    incomingEtaDays: null,
  },

  // MED-002 Amoxicillin
  {
    facilityId: "fac-city-general",
    medicineId: "MED-002",
    reservedStock: 400,
    safetyStock: 1200,
    reorderLevel: 2000,
    maxStorageCapacity: 7000,
    confirmedIncomingStock: 0,
    incomingEtaDays: null,
  },
  {
    facilityId: "fac-chc-north",
    medicineId: "MED-002",
    reservedStock: 100,
    safetyStock: 400,
    reorderLevel: 700,
    maxStorageCapacity: 2200,
    confirmedIncomingStock: 0,
    incomingEtaDays: null,
  },
  {
    facilityId: "fac-dmc-south",
    medicineId: "MED-002",
    reservedStock: 60,
    safetyStock: 600,
    reorderLevel: 1100,
    maxStorageCapacity: 2600,
    confirmedIncomingStock: 800,
    incomingEtaDays: 7,
  },

  // MED-003 ORS
  {
    facilityId: "fac-city-general",
    medicineId: "MED-003",
    reservedStock: 250,
    safetyStock: 800,
    reorderLevel: 1400,
    maxStorageCapacity: 4500,
    confirmedIncomingStock: 0,
    incomingEtaDays: null,
  },
  {
    facilityId: "fac-chc-north",
    medicineId: "MED-003",
    reservedStock: 60,
    safetyStock: 350,
    reorderLevel: 650,
    maxStorageCapacity: 1800,
    confirmedIncomingStock: 0,
    incomingEtaDays: null,
  },
  {
    facilityId: "fac-dmc-south",
    medicineId: "MED-003",
    reservedStock: 200,
    safetyStock: 600,
    reorderLevel: 1100,
    maxStorageCapacity: 4200,
    confirmedIncomingStock: 0,
    incomingEtaDays: null,
  },

  // MED-004 Insulin Glargine
  {
    facilityId: "fac-city-general",
    medicineId: "MED-004",
    reservedStock: 25,
    safetyStock: 90,
    reorderLevel: 160,
    maxStorageCapacity: 450,
    confirmedIncomingStock: 0,
    incomingEtaDays: null,
  },
  {
    facilityId: "fac-chc-north",
    medicineId: "MED-004",
    reservedStock: 4,
    safetyStock: 40,
    reorderLevel: 75,
    maxStorageCapacity: 160,
    confirmedIncomingStock: 40,
    incomingEtaDays: 8,
  },
  {
    facilityId: "fac-dmc-south",
    medicineId: "MED-004",
    reservedStock: 10,
    safetyStock: 50,
    reorderLevel: 95,
    maxStorageCapacity: 250,
    confirmedIncomingStock: 0,
    incomingEtaDays: null,
  },

  // MED-005 Salbutamol Inhaler
  {
    facilityId: "fac-city-general",
    medicineId: "MED-005",
    reservedStock: 30,
    safetyStock: 140,
    reorderLevel: 260,
    maxStorageCapacity: 700,
    confirmedIncomingStock: 120,
    incomingEtaDays: 5,
  },
  {
    facilityId: "fac-chc-north",
    medicineId: "MED-005",
    reservedStock: 15,
    safetyStock: 55,
    reorderLevel: 100,
    maxStorageCapacity: 350,
    confirmedIncomingStock: 0,
    incomingEtaDays: null,
  },
  {
    facilityId: "fac-dmc-south",
    medicineId: "MED-005",
    reservedStock: 6,
    safetyStock: 75,
    reorderLevel: 150,
    maxStorageCapacity: 280,
    confirmedIncomingStock: 0,
    incomingEtaDays: null,
  },

  // MED-006 Cefixime 200mg
  {
    facilityId: "fac-city-general",
    medicineId: "MED-006",
    reservedStock: 60,
    safetyStock: 500,
    reorderLevel: 900,
    maxStorageCapacity: 2500,
    confirmedIncomingStock: 0,
    incomingEtaDays: null,
  },
  {
    facilityId: "fac-chc-north",
    medicineId: "MED-006",
    reservedStock: 20,
    safetyStock: 250,
    reorderLevel: 450,
    maxStorageCapacity: 1200,
    confirmedIncomingStock: 0,
    incomingEtaDays: null,
  },
  {
    facilityId: "fac-dmc-south",
    medicineId: "MED-006",
    reservedStock: 40,
    safetyStock: 300,
    reorderLevel: 550,
    maxStorageCapacity: 1600,
    confirmedIncomingStock: 200,
    incomingEtaDays: 7,
  },

  // MED-007 Amlodipine 5mg
  {
    facilityId: "fac-city-general",
    medicineId: "MED-007",
    reservedStock: 200,
    safetyStock: 750,
    reorderLevel: 1400,
    maxStorageCapacity: 5000,
    confirmedIncomingStock: 0,
    incomingEtaDays: null,
  },
  {
    facilityId: "fac-chc-north",
    medicineId: "MED-007",
    reservedStock: 80,
    safetyStock: 300,
    reorderLevel: 600,
    maxStorageCapacity: 2000,
    confirmedIncomingStock: 0,
    incomingEtaDays: null,
  },
  {
    facilityId: "fac-dmc-south",
    medicineId: "MED-007",
    reservedStock: 100,
    safetyStock: 400,
    reorderLevel: 800,
    maxStorageCapacity: 3500,
    confirmedIncomingStock: 0,
    incomingEtaDays: null,
  },

  // MED-008 Epinephrine 1mg/mL
  {
    facilityId: "fac-city-general",
    medicineId: "MED-008",
    reservedStock: 20,
    safetyStock: 75,
    reorderLevel: 140,
    maxStorageCapacity: 400,
    confirmedIncomingStock: 0,
    incomingEtaDays: null,
  },
  {
    facilityId: "fac-chc-north",
    medicineId: "MED-008",
    reservedStock: 3,
    safetyStock: 35,
    reorderLevel: 70,
    maxStorageCapacity: 150,
    confirmedIncomingStock: 0,
    incomingEtaDays: null,
  },
  {
    facilityId: "fac-dmc-south",
    medicineId: "MED-008",
    reservedStock: 20,
    safetyStock: 60,
    reorderLevel: 110,
    maxStorageCapacity: 400,
    confirmedIncomingStock: 0,
    incomingEtaDays: null,
  },
];

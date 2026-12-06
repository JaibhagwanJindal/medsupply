import type { ConsumptionDay, ConsumptionHistoryRecord } from "@/types/supply";
import { addDaysIso } from "@/lib/utils/date";

/**
 * Generates deterministic 21-day historical consumption records (2026-11-15 to 2026-12-05).
 * Uses deterministic periodic weekday/weekend oscillation around each facility's base rate.
 */
function buildDeterministicHistory(
  baseDailyUnits: number,
  seedOffset: number,
  days = 21,
): ConsumptionDay[] {
  const startDate = "2026-11-15";
  const result: ConsumptionDay[] = [];
  for (let i = 0; i < days; i++) {
    const date = addDaysIso(startDate, i);
    // Deterministic cycle: +/- ~10% oscillation with zero randomness
    const wave = ((i + seedOffset) % 7) - 3; // -3..+3
    const adjustment = Math.round(baseDailyUnits * wave * 0.03);
    const unitsConsumed = Math.max(1, baseDailyUnits + adjustment);
    result.push({ date, unitsConsumed });
  }
  return result;
}

export const SIMULATED_CONSUMPTION_HISTORY: ConsumptionHistoryRecord[] = [
  // MED-001 Paracetamol 500mg
  {
    facilityId: "fac-city-general",
    medicineId: "MED-001",
    dailyHistory: buildDeterministicHistory(180, 0),
  },
  {
    facilityId: "fac-chc-north",
    medicineId: "MED-001",
    dailyHistory: buildDeterministicHistory(100, 1),
  },
  {
    facilityId: "fac-dmc-south",
    medicineId: "MED-001",
    dailyHistory: buildDeterministicHistory(135, 2),
  },

  // MED-002 Amoxicillin 500mg
  {
    facilityId: "fac-city-general",
    medicineId: "MED-002",
    dailyHistory: buildDeterministicHistory(140, 1),
  },
  {
    facilityId: "fac-chc-north",
    medicineId: "MED-002",
    dailyHistory: buildDeterministicHistory(58, 2),
  },
  {
    facilityId: "fac-dmc-south",
    medicineId: "MED-002",
    dailyHistory: buildDeterministicHistory(115, 3),
  },

  // MED-003 ORS Rehydration Salts
  {
    facilityId: "fac-city-general",
    medicineId: "MED-003",
    dailyHistory: buildDeterministicHistory(105, 2),
  },
  {
    facilityId: "fac-chc-north",
    medicineId: "MED-003",
    dailyHistory: buildDeterministicHistory(61, 0),
  },
  {
    facilityId: "fac-dmc-south",
    medicineId: "MED-003",
    dailyHistory: buildDeterministicHistory(88, 4),
  },

  // MED-004 Insulin Glargine
  {
    facilityId: "fac-city-general",
    medicineId: "MED-004",
    dailyHistory: buildDeterministicHistory(10, 1),
  },
  {
    facilityId: "fac-chc-north",
    medicineId: "MED-004",
    dailyHistory: buildDeterministicHistory(7, 2),
  },
  {
    facilityId: "fac-dmc-south",
    medicineId: "MED-004",
    dailyHistory: buildDeterministicHistory(8, 3),
  },

  // MED-005 Salbutamol Inhaler
  {
    facilityId: "fac-city-general",
    medicineId: "MED-005",
    dailyHistory: buildDeterministicHistory(22, 0),
  },
  {
    facilityId: "fac-chc-north",
    medicineId: "MED-005",
    dailyHistory: buildDeterministicHistory(8, 1),
  },
  {
    facilityId: "fac-dmc-south",
    medicineId: "MED-005",
    dailyHistory: buildDeterministicHistory(13, 2),
  },

  // MED-006 Cefixime 200mg
  {
    facilityId: "fac-city-general",
    medicineId: "MED-006",
    dailyHistory: buildDeterministicHistory(78, 3),
  },
  {
    facilityId: "fac-chc-north",
    medicineId: "MED-006",
    dailyHistory: buildDeterministicHistory(42, 4),
  },
  {
    facilityId: "fac-dmc-south",
    medicineId: "MED-006",
    dailyHistory: buildDeterministicHistory(45, 5),
  },

  // MED-007 Amlodipine 5mg
  {
    facilityId: "fac-city-general",
    medicineId: "MED-007",
    dailyHistory: buildDeterministicHistory(120, 2),
  },
  {
    facilityId: "fac-chc-north",
    medicineId: "MED-007",
    dailyHistory: buildDeterministicHistory(48, 3),
  },
  {
    facilityId: "fac-dmc-south",
    medicineId: "MED-007",
    dailyHistory: buildDeterministicHistory(55, 1),
  },

  // MED-008 Epinephrine 1mg/mL
  {
    facilityId: "fac-city-general",
    medicineId: "MED-008",
    dailyHistory: buildDeterministicHistory(9, 4),
  },
  {
    facilityId: "fac-chc-north",
    medicineId: "MED-008",
    dailyHistory: buildDeterministicHistory(6, 5),
  },
  {
    facilityId: "fac-dmc-south",
    medicineId: "MED-008",
    dailyHistory: buildDeterministicHistory(7, 2),
  },
];

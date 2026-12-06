import type { ScenarioDefinition, ScenarioId } from "@/types/supply";

export const SCENARIOS: Record<ScenarioId, ScenarioDefinition> = {
  normal: {
    id: "normal",
    name: "Normal Supply Baseline",
    shortLabel: "Normal Supply",
    description:
      "Baseline daily consumption and standard regional supplier & inter-facility transit lead times.",
    demandMultiplier: 1.0,
    supplierLeadTimeMultiplier: 1.0,
    supplierLeadTimeExtraDays: 0,
    incomingDelayDays: 0,
    transferLeadTimeExtraDays: 0,
  },
  "demand-surge": {
    id: "demand-surge",
    name: "Sudden Demand Surge (+50%)",
    shortLabel: "Demand Surge",
    description:
      "Simulates an acute regional respiratory/fever outbreak (+50% baseline demand, +75% on antibiotics/respiratory/analgesics) and +1 day transit congestion.",
    demandMultiplier: 1.5,
    supplierLeadTimeMultiplier: 1.15,
    supplierLeadTimeExtraDays: 1,
    incomingDelayDays: 2,
    transferLeadTimeExtraDays: 1,
    categoryDemandMultipliers: {
      Analgesic: 1.75,
      Antibiotic: 1.75,
      Respiratory: 1.8,
      Rehydration: 1.65,
    },
  },
  "supplier-delay": {
    id: "supplier-delay",
    name: "Delayed Supplier Delivery (+6d)",
    shortLabel: "Supplier Delay",
    description:
      "Simulates upstream manufacturer disruption: +6 days supplier lead time, +7 days delay on incoming orders, and slight (+10%) precautionary demand buffer.",
    demandMultiplier: 1.1,
    supplierLeadTimeMultiplier: 1.4,
    supplierLeadTimeExtraDays: 6,
    incomingDelayDays: 7,
    transferLeadTimeExtraDays: 0,
  },
};

export const SCENARIO_LIST: ScenarioDefinition[] = [
  SCENARIOS.normal,
  SCENARIOS["demand-surge"],
  SCENARIOS["supplier-delay"],
];

export function getScenarioDefinition(scenarioId: string | undefined | null): ScenarioDefinition {
  if (scenarioId && scenarioId in SCENARIOS) {
    return SCENARIOS[scenarioId as ScenarioId];
  }
  return SCENARIOS.normal;
}

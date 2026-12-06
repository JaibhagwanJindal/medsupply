export type FacilityId = 'fac-city-general' | 'fac-chc-north' | 'fac-dmc-south';

export type RiskLevel = 'critical' | 'high' | 'moderate' | 'healthy';

export type MedicineCategory =
  | 'Analgesic'
  | 'Antibiotic'
  | 'Rehydration'
  | 'Antidiabetic'
  | 'Respiratory'
  | 'Cardiovascular'
  | 'Critical Care';

export type ScenarioId = 'normal' | 'demand-surge' | 'supplier-delay';

export interface Facility {
  id: string;
  name: string;
  shortName: string;
  type: 'Tertiary Hospital' | 'Community Health Centre' | 'District Medical Centre';
  location: string;
  totalBedCapacity: number;
  transitLeadTimeDays: Record<string, number>;
}

export interface Medicine {
  id: string;
  name: string;
  genericName: string;
  category: MedicineCategory;
  unit: string;
  unitCostUsd: number;
  supplierLeadTimeDays: number;
  minOrderQuantity: number;
  criticality: 'Essential' | 'High' | 'Standard';
  coldChainRequired: boolean;
}

export interface BatchRecord {
  batchId: string;
  medicineId: string;
  facilityId: string;
  quantity: number;
  manufacturingDate: string;
  expiryDate: string;
}

export interface FacilityMedicineConfig {
  facilityId: string;
  medicineId: string;
  reservedStock: number;
  safetyStock: number;
  reorderLevel: number;
  maxStorageCapacity: number;
  confirmedIncomingStock: number;
  incomingEtaDays: number | null;
}

export interface ConsumptionDay {
  date: string;
  unitsConsumed: number;
}

export interface ConsumptionHistoryRecord {
  facilityId: string;
  medicineId: string;
  dailyHistory: ConsumptionDay[];
}

export interface ScenarioDefinition {
  id: ScenarioId;
  name: string;
  shortLabel: string;
  description: string;
  demandMultiplier: number;
  supplierLeadTimeMultiplier: number;
  supplierLeadTimeExtraDays: number;
  incomingDelayDays: number;
  transferLeadTimeExtraDays: number;
  categoryDemandMultipliers?: Partial<Record<MedicineCategory, number>>;
}

export interface SimulationOverrides {
  demandMultiplier?: number;
  supplierLeadTimeExtraDays?: number;
  approvedTransferIds?: string[];
  rejectedTransferIds?: string[];
  acceptedProcurementIds?: string[];
  dismissedProcurementIds?: string[];
  facilityMedicineOverrides?: Record<
    string,
    {
      stockDelta?: number;
      dailyConsumptionOverride?: number;
    }
  >;
}

export interface ForecastPoint {
  day: number;
  date: string;
  projectedStock: number;
  baselineNoIncomingStock: number;
  reorderLevel: number;
  safetyStock: number;
  incomingArrived: number;
}

export interface StockoutAssessment {
  facilityId: string;
  facilityName: string;
  medicineId: string;
  medicineName: string;
  category: MedicineCategory;
  unit: string;
  totalBatchStock: number;
  expiredStock: number;
  usableStock: number;
  reservedStock: number;
  netAvailableStock: number;
  safetyStock: number;
  reorderLevel: number;
  maxStorageCapacity: number;
  confirmedIncomingStock: number;
  incomingEtaDays: number | null;
  averageDailyConsumption: number;
  daysRemaining: number | null;
  predictedStockoutDate: string | null;
  riskLevel: RiskLevel;
  projected7dStock: number;
  projected14dStock: number;
  projected30dStock: number;
  forecast7d: ForecastPoint[];
  forecast14d: ForecastPoint[];
  forecast30d: ForecastPoint[];
  earliestExpiryDate: string | null;
  daysUntilEarliestExpiry: number | null;
  warnings: string[];
}

export interface BatchExpiryAnalysis {
  batchId: string;
  medicineId: string;
  medicineName: string;
  facilityId: string;
  facilityName: string;
  unit: string;
  quantity: number;
  manufacturingDate: string;
  expiryDate: string;
  daysUntilExpiry: number;
  isExpired: boolean;
  isExpiringSoon: boolean;
  fefoRank: number | null;
  estimatedUsedBeforeExpiry: number;
  potentialWastage: number;
  utilizationRatePct: number;
  status: 'expired' | 'wastage-risk' | 'expiring-soon-consumed' | 'healthy';
}

export interface ExpirySummaryItem {
  facilityId: string;
  facilityName: string;
  medicineId: string;
  medicineName: string;
  unit: string;
  totalQuantity: number;
  expiredQuantity: number;
  expiringWithin30DaysQuantity: number;
  estimatedWastageQuantity: number;
  estimatedUsableBeforeExpiry: number;
  earliestUsableExpiryDate: string | null;
  daysUntilEarliestExpiry: number | null;
  batches: BatchExpiryAnalysis[];
  recommendations: string[];
}

export interface RedistributionConstraintCheck {
  name: string;
  passed: boolean;
  detail: string;
}

export interface RedistributionProposal {
  id: string;
  medicineId: string;
  medicineName: string;
  category: MedicineCategory;
  unit: string;
  sourceFacilityId: string;
  sourceFacilityName: string;
  destinationFacilityId: string;
  destinationFacilityName: string;
  recommendedQuantity: number;
  transitLeadTimeDays: number;
  estimatedArrivalDate: string;
  donorStockBefore: number;
  donorStockAfter: number;
  donorSafetyStock: number;
  donorDaysBefore: number | null;
  donorDaysAfter: number | null;
  recipientStockBefore: number;
  recipientStockAfter: number;
  recipientDaysBefore: number | null;
  recipientDaysAfter: number | null;
  recipientRiskBefore: RiskLevel;
  recipientRiskAfter: RiskLevel;
  wastagePreventedUnits: number;
  estimatedValueSavedUsd: number;
  batchIdsUsed: string[];
  earliestBatchExpiry: string;
  priority: 'critical' | 'high' | 'moderate';
  score: number;
  checks: RedistributionConstraintCheck[];
  explanation: string;
}

export type ProcurementPriority = 'critical' | 'high' | 'medium' | 'low';

export interface ProcurementRecommendation {
  id: string;
  medicineId: string;
  medicineName: string;
  category: MedicineCategory;
  unit: string;
  facilityId: string;
  facilityName: string;
  currentUsableStock: number;
  reservedStock: number;
  netAvailableStock: number;
  confirmedIncomingStock: number;
  averageDailyConsumption: number;
  effectiveLeadTimeDays: number;
  planningHorizonDays: number;
  forecastDemandDuringWindow: number;
  safetyStock: number;
  rawShortfall: number;
  minOrderQuantity: number;
  suggestedOrderQuantity: number;
  estimatedCostUsd: number;
  recommendedOrderDate: string;
  daysUntilOrderDeadline: number;
  priority: ProcurementPriority;
  explanation: string;
}

export interface DashboardKPIs {
  totalMedicinesTracked: number;
  facilitiesConnected: number;
  medicinesAtStockoutRisk: number;
  criticalStockoutCount: number;
  medicinesExpiringSoon: number;
  totalPotentialWastageUnits: number;
  suggestedTransfersCount: number;
  totalTransferUnits: number;
  procurementOrdersRequired: number;
  estimatedValueProtectedUsd: number;
}

export interface FacilityOverview {
  facility: Facility;
  totalUsableUnits: number;
  totalCapacityUnits: number;
  utilizationPct: number;
  criticalCount: number;
  highRiskCount: number;
  moderateRiskCount: number;
  healthyCount: number;
  expiringSoonBatches: number;
  potentialWastageUnits: number;
}

export interface DeterministicDecisionSummary {
  headline: string;
  topRisks: string[];
  topTransfers: string[];
  topProcurements: string[];
  expiryActions: string[];
}

export interface SupplyIntelligenceSnapshot {
  referenceDate: string;
  isSimulatedData: true;
  scenario: ScenarioDefinition;
  effectiveDemandMultiplier: number;
  kpis: DashboardKPIs;
  facilities: Facility[];
  medicines: Medicine[];
  facilityOverviews: FacilityOverview[];
  stockoutAssessments: StockoutAssessment[];
  expirySummaries: ExpirySummaryItem[];
  redistributionProposals: RedistributionProposal[];
  procurementRecommendations: ProcurementRecommendation[];
  deterministicSummary: DeterministicDecisionSummary;
}

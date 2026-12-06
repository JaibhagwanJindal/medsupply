"use client";

import { AlertTriangle, ArrowLeftRight, Building2, Clock, Layers } from "lucide-react";
import { AiDecisionCard } from "@/components/dashboard/AiDecisionCard";
import { ExpirySummaryPanel } from "@/components/dashboard/ExpirySummaryPanel";
import { FacilityOverviewPanel } from "@/components/dashboard/FacilityOverviewPanel";
import { RedistributionPreviewPanel } from "@/components/dashboard/RedistributionPreviewPanel";
import { StockoutForecastPanel } from "@/components/dashboard/StockoutForecastPanel";
import { SupplyImpactPanel } from "@/components/dashboard/SupplyImpactPanel";
import type { ActiveTab } from "@/components/layout/HeaderBar";
import { KpiCard } from "@/components/shared/KpiCard";
import type { SupplyIntelligenceSnapshot } from "@/types/supply";

interface CommandDashboardProps {
  snapshot: SupplyIntelligenceSnapshot;
  selectedFacilityId: string;
  demandMultiplier: number;
  approvedTransferIds: string[];
  rejectedTransferIds: string[];
  onApproveTransfer: (id: string) => void;
  onRejectTransfer: (id: string) => void;
  onNavigate: (tab: ActiveTab) => void;
}

/**
 * Primary executive Command Dashboard combining top KPIs, predictive stockout
 * charts, facility overview, AI Decision Centre, FEFO expiry summary,
 * redistribution preview, and supply impact metrics.
 */
export function CommandDashboard({
  snapshot,
  selectedFacilityId,
  demandMultiplier,
  approvedTransferIds,
  rejectedTransferIds,
  onApproveTransfer,
  onRejectTransfer,
  onNavigate,
}: CommandDashboardProps) {
  const { kpis } = snapshot;
  const approvedSet = new Set(approvedTransferIds);
  const rejectedSet = new Set(rejectedTransferIds);

  const visibleAssessments =
    selectedFacilityId === "all"
      ? snapshot.stockoutAssessments
      : snapshot.stockoutAssessments.filter((a) => a.facilityId === selectedFacilityId);

  const wastageExposure = [...snapshot.expirySummaries]
    .filter(
      (e) =>
        (selectedFacilityId === "all" || e.facilityId === selectedFacilityId) &&
        (e.expiringWithin30DaysQuantity > 0 || e.expiredQuantity > 0),
    )
    .sort((a, b) => b.estimatedWastageQuantity - a.estimatedWastageQuantity);

  const visibleProposals = snapshot.redistributionProposals.filter(
    (p) =>
      selectedFacilityId === "all" ||
      p.sourceFacilityId === selectedFacilityId ||
      p.destinationFacilityId === selectedFacilityId,
  );

  const totalWastageUnitsPreventable = visibleProposals
    .filter((p) => !rejectedSet.has(p.id))
    .reduce((s, p) => s + p.wastagePreventedUnits, 0);

  return (
    <div className="space-y-6">
      <section aria-label="Key Supply Chain Metrics" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <KpiCard
          label="Medicines Tracked"
          value={kpis.totalMedicinesTracked}
          subtext="Essential medicine lines monitored"
          icon={Layers}
          accent="blue"
        />
        <KpiCard
          label="Facilities Connected"
          value={kpis.facilitiesConnected}
          subtext="Regional hospital & clinic network"
          icon={Building2}
          accent="emerald"
        />
        <KpiCard
          label="At Stockout Risk"
          value={kpis.medicinesAtStockoutRisk}
          subtext={`${kpis.criticalStockoutCount} critical facility line(s) ≤3d`}
          icon={AlertTriangle}
          accent="red"
        />
        <KpiCard
          label="Expiring Soon"
          value={kpis.medicinesExpiringSoon}
          subtext={`${kpis.totalPotentialWastageUnits.toLocaleString()} units at wastage risk`}
          icon={Clock}
          accent="amber"
        />
        <KpiCard
          label="Suggested Transfers"
          value={kpis.suggestedTransfersCount}
          subtext={`${kpis.totalTransferUnits.toLocaleString()} units transferable safely`}
          icon={ArrowLeftRight}
          accent="purple"
        />
      </section>

      <div className="grid gap-6 lg:grid-cols-12">
        <StockoutForecastPanel
          medicines={snapshot.medicines}
          visibleAssessments={visibleAssessments}
          onNavigate={onNavigate}
        />
        <FacilityOverviewPanel
          facilityOverviews={snapshot.facilityOverviews}
          selectedFacilityId={selectedFacilityId}
        />
      </div>

      <AiDecisionCard
        scenarioId={snapshot.scenario.id}
        facilityId={selectedFacilityId}
        demandMultiplier={demandMultiplier}
        approvedTransferIds={approvedTransferIds}
        deterministicSummary={snapshot.deterministicSummary}
      />

      <div className="grid gap-6 lg:grid-cols-12">
        <ExpirySummaryPanel wastageExposure={wastageExposure} onNavigate={onNavigate} />
        <RedistributionPreviewPanel
          visibleProposals={visibleProposals}
          approvedSet={approvedSet}
          rejectedSet={rejectedSet}
          onApproveTransfer={onApproveTransfer}
          onRejectTransfer={onRejectTransfer}
          onNavigate={onNavigate}
        />
        <SupplyImpactPanel
          kpis={kpis}
          totalWastageUnitsPreventable={totalWastageUnitsPreventable}
          onNavigate={onNavigate}
        />
      </div>
    </div>
  );
}

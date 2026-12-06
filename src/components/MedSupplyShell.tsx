"use client";

import { useMemo, useState } from "react";
import { CommandDashboard } from "@/components/dashboard/CommandDashboard";
import { InventoryForecastSection } from "@/components/inventory/InventoryForecastSection";
import { HeaderBar, type ActiveTab } from "@/components/layout/HeaderBar";
import { ProcurementSection } from "@/components/procurement/ProcurementSection";
import { RedistributionSection } from "@/components/redistribution/RedistributionSection";
import { ReportsSection } from "@/components/reports/ReportsSection";
import { useSimulationState } from "@/lib/hooks/useSimulationState";
import { computeSupplySnapshot } from "@/lib/services/supplyEngine";
import type { SupplyIntelligenceSnapshot } from "@/types/supply";

/**
 * Interactive client shell coordinating section navigation, scenario simulation,
 * localStorage persistence, and live deterministic recalculation.
 */
export function MedSupplyShell({
  initialSnapshot,
}: {
  initialSnapshot: SupplyIntelligenceSnapshot;
}) {
  const [activeTab, setActiveTab] = useState<ActiveTab>("dashboard");
  const { simState, updateState, toggleTransfer, toggleProcurement, resetSimulation } =
    useSimulationState();

  const snapshot = useMemo(() => {
    const isDefault =
      simState.scenarioId === "normal" &&
      simState.demandMultiplier === 1 &&
      simState.leadTimeExtraDays === 0 &&
      simState.approvedTransferIds.length === 0 &&
      simState.rejectedTransferIds.length === 0;

    if (isDefault) {
      return initialSnapshot;
    }

    return computeSupplySnapshot({
      scenarioId: simState.scenarioId,
      overrides: {
        demandMultiplier: simState.demandMultiplier,
        supplierLeadTimeExtraDays: simState.leadTimeExtraDays,
        approvedTransferIds: simState.approvedTransferIds,
        rejectedTransferIds: simState.rejectedTransferIds,
      },
    });
  }, [initialSnapshot, simState]);

  return (
    <div className="flex min-h-screen flex-col bg-[#060c1a]">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-sky-500 focus:px-3 focus:py-2 focus:text-xs focus:font-semibold focus:text-slate-950"
      >
        Skip to main content
      </a>

      <HeaderBar
        activeTab={activeTab}
        onTabChange={setActiveTab}
        facilities={snapshot.facilities}
        selectedFacilityId={simState.selectedFacilityId}
        onFacilityChange={(facilityId) =>
          updateState((prev) => ({ ...prev, selectedFacilityId: facilityId }))
        }
        scenarioId={simState.scenarioId}
        onScenarioChange={(scenarioId) =>
          updateState((prev) => ({ ...prev, scenarioId }))
        }
        demandMultiplier={simState.demandMultiplier}
        onDemandMultiplierChange={(demandMultiplier) =>
          updateState((prev) => ({ ...prev, demandMultiplier }))
        }
        leadTimeExtraDays={simState.leadTimeExtraDays}
        onLeadTimeExtraDaysChange={(leadTimeExtraDays) =>
          updateState((prev) => ({ ...prev, leadTimeExtraDays }))
        }
        onResetSimulation={resetSimulation}
        approvedTransfersCount={simState.approvedTransferIds.length}
        acceptedProcurementsCount={simState.acceptedProcurementIds.length}
        referenceDate={snapshot.referenceDate}
      />

      <main id="main-content" className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 lg:px-8">
        <div
          role="status"
          aria-live="polite"
          className="mb-5 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#1a2c4f] bg-[#0a1326] px-4 py-2.5 text-xs"
        >
          <p className="text-slate-300">
            <strong className="text-sky-300">{snapshot.scenario.name}:</strong>{" "}
            {snapshot.scenario.description}
          </p>
          <span className="font-mono text-[11px] text-slate-400">
            Effective Demand: {snapshot.effectiveDemandMultiplier}x
          </span>
        </div>

        {activeTab === "dashboard" && (
          <CommandDashboard
            snapshot={snapshot}
            selectedFacilityId={simState.selectedFacilityId}
            demandMultiplier={simState.demandMultiplier}
            approvedTransferIds={simState.approvedTransferIds}
            rejectedTransferIds={simState.rejectedTransferIds}
            onApproveTransfer={(id) => toggleTransfer(id, "approve")}
            onRejectTransfer={(id) => toggleTransfer(id, "reject")}
            onNavigate={setActiveTab}
          />
        )}

        {activeTab === "inventory" && (
          <InventoryForecastSection
            snapshot={snapshot}
            selectedFacilityId={simState.selectedFacilityId}
          />
        )}

        {activeTab === "redistribution" && (
          <RedistributionSection
            snapshot={snapshot}
            selectedFacilityId={simState.selectedFacilityId}
            scenarioId={simState.scenarioId}
            demandMultiplier={simState.demandMultiplier}
            approvedTransferIds={simState.approvedTransferIds}
            rejectedTransferIds={simState.rejectedTransferIds}
            onApproveTransfer={(id) => toggleTransfer(id, "approve")}
            onRejectTransfer={(id) => toggleTransfer(id, "reject")}
          />
        )}

        {activeTab === "procurement" && (
          <ProcurementSection
            snapshot={snapshot}
            selectedFacilityId={simState.selectedFacilityId}
            acceptedProcurementIds={simState.acceptedProcurementIds}
            dismissedProcurementIds={simState.dismissedProcurementIds}
            onAcceptProcurement={(id) => toggleProcurement(id, "accept")}
            onDismissProcurement={(id) => toggleProcurement(id, "dismiss")}
          />
        )}

        {activeTab === "reports" && (
          <ReportsSection
            snapshot={snapshot}
            selectedFacilityId={simState.selectedFacilityId}
          />
        )}
      </main>

      <footer className="border-t border-[#1a2c4f] bg-[#081022] py-4 text-center text-xs text-slate-400">
        <div className="mx-auto max-w-7xl px-4">
          Project MedSupply · Predict · Plan · Prevent · Simulated supply-chain demonstration
          dataset (not live hospital inventory or clinical guidance).
        </div>
      </footer>
    </div>
  );
}

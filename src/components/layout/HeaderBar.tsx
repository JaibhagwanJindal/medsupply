"use client";

import {
  Activity,
  ArrowLeftRight,
  BarChart3,
  FileSpreadsheet,
  LayoutDashboard,
  PackageSearch,
  RotateCcw,
  ShoppingCart,
  SlidersHorizontal,
} from "lucide-react";
import { SCENARIO_LIST } from "@/lib/data/scenarios";
import type { Facility, ScenarioId } from "@/types/supply";

export type ActiveTab =
  | "dashboard"
  | "inventory"
  | "redistribution"
  | "procurement"
  | "reports";

interface HeaderBarProps {
  activeTab: ActiveTab;
  onTabChange: (tab: ActiveTab) => void;
  facilities: Facility[];
  selectedFacilityId: string;
  onFacilityChange: (facilityId: string) => void;
  scenarioId: ScenarioId;
  onScenarioChange: (scenarioId: ScenarioId) => void;
  demandMultiplier: number;
  onDemandMultiplierChange: (multiplier: number) => void;
  leadTimeExtraDays: number;
  onLeadTimeExtraDaysChange: (days: number) => void;
  onResetSimulation: () => void;
  approvedTransfersCount: number;
  acceptedProcurementsCount: number;
  referenceDate: string;
}

const NAV_ITEMS: { id: ActiveTab; label: string; icon: typeof LayoutDashboard }[] = [
  { id: "dashboard", label: "Dashboard", icon: LayoutDashboard },
  { id: "inventory", label: "Inventory & Forecast", icon: PackageSearch },
  { id: "redistribution", label: "Redistribution", icon: ArrowLeftRight },
  { id: "procurement", label: "Procurement", icon: ShoppingCart },
  { id: "reports", label: "Reports", icon: FileSpreadsheet },
];

export function HeaderBar({
  activeTab,
  onTabChange,
  facilities,
  selectedFacilityId,
  onFacilityChange,
  scenarioId,
  onScenarioChange,
  demandMultiplier,
  onDemandMultiplierChange,
  leadTimeExtraDays,
  onLeadTimeExtraDaysChange,
  onResetSimulation,
  approvedTransfersCount,
  acceptedProcurementsCount,
  referenceDate,
}: HeaderBarProps) {
  const hasCustomChanges =
    scenarioId !== "normal" ||
    demandMultiplier !== 1 ||
    leadTimeExtraDays !== 0 ||
    approvedTransfersCount > 0 ||
    acceptedProcurementsCount > 0;

  return (
    <header className="border-b border-[#1e3156] bg-[#081022]/95 backdrop-blur-md">
      <div className="mx-auto max-w-7xl px-4 py-3 sm:px-6 lg:px-8">
        {/* Top Row: Identity + Global Selectors */}
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-sky-400/40 bg-gradient-to-br from-sky-500/25 to-blue-600/20 text-sky-300 shadow-inner">
              <Activity className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-lg font-bold tracking-tight text-white sm:text-xl">
                  Project MedSupply
                </h1>
                <span className="rounded-full border border-sky-500/40 bg-sky-500/10 px-2 py-0.5 text-[11px] font-medium text-sky-300">
                  Predict · Plan · Prevent
                </span>
                <span
                  className="rounded-full border border-amber-500/35 bg-amber-500/10 px-2 py-0.5 text-[11px] font-medium text-amber-200"
                  title="All facility records, forecasts, and transfer/procurement actions are simulated demonstration data."
                >
                  Simulated Demo Data · {referenceDate}
                </span>
              </div>
              <p className="text-xs text-slate-400">
                AI-powered last-mile medicine supply intelligence across regional health facilities
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <label className="flex flex-col gap-1 text-[11px] font-medium text-slate-400">
              <span>Facility Scope</span>
              <select
                aria-label="Filter by facility"
                value={selectedFacilityId}
                onChange={(e) => onFacilityChange(e.target.value)}
                className="rounded-lg border border-[#243b67] bg-[#0d172c] px-2.5 py-1.5 text-xs font-medium text-slate-100 hover:border-sky-500/50"
              >
                <option value="all">All Connected Facilities ({facilities.length})</option>
                {facilities.map((facility) => (
                  <option key={facility.id} value={facility.id}>
                    {facility.name} ({facility.shortName})
                  </option>
                ))}
              </select>
            </label>

            <label className="flex flex-col gap-1 text-[11px] font-medium text-slate-400">
              <span>Scenario Simulator</span>
              <select
                aria-label="Select supply scenario"
                value={scenarioId}
                onChange={(e) => onScenarioChange(e.target.value as ScenarioId)}
                className="rounded-lg border border-[#243b67] bg-[#0d172c] px-2.5 py-1.5 text-xs font-medium text-slate-100 hover:border-sky-500/50"
              >
                {SCENARIO_LIST.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </div>

        {/* Interactive Simulator Strip */}
        <div className="mt-3 flex flex-col gap-3 rounded-xl border border-[#1a2c4f] bg-[#0b1428] px-3.5 py-2.5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-4">
            <div className="flex items-center gap-1.5 text-xs font-medium text-sky-300">
              <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
              <span>What-If Controls:</span>
            </div>

            <label className="flex items-center gap-2 text-xs text-slate-300">
              <span>Demand Factor</span>
              <input
                type="range"
                aria-label="Custom demand multiplier"
                min={0.6}
                max={2.2}
                step={0.1}
                value={demandMultiplier}
                onChange={(e) => onDemandMultiplierChange(Number(e.target.value))}
                className="h-1.5 w-24 accent-sky-400"
              />
              <span className="w-10 text-right font-mono text-xs font-semibold text-sky-300 tabular-nums">
                {demandMultiplier.toFixed(1)}x
              </span>
            </label>

            <label className="flex items-center gap-2 text-xs text-slate-300">
              <span>Extra Supplier Delay</span>
              <input
                type="range"
                aria-label="Extra supplier lead time days"
                min={0}
                max={12}
                step={1}
                value={leadTimeExtraDays}
                onChange={(e) => onLeadTimeExtraDaysChange(Number(e.target.value))}
                className="h-1.5 w-24 accent-amber-400"
              />
              <span className="w-9 text-right font-mono text-xs font-semibold text-amber-300 tabular-nums">
                +{leadTimeExtraDays}d
              </span>
            </label>
          </div>

          <div className="flex items-center gap-3">
            {(approvedTransfersCount > 0 || acceptedProcurementsCount > 0) && (
              <span className="inline-flex items-center gap-1 text-xs text-emerald-300">
                <BarChart3 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>
                  {approvedTransfersCount} transfer(s), {acceptedProcurementsCount} PO(s) simulated
                </span>
              </span>
            )}
            {hasCustomChanges && (
              <button
                type="button"
                onClick={onResetSimulation}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-600/70 bg-slate-800/70 px-2.5 py-1 text-xs font-medium text-slate-200 transition hover:border-sky-400/50 hover:text-white"
              >
                <RotateCcw className="h-3 w-3" aria-hidden="true" />
                Reset
              </button>
            )}
          </div>
        </div>

        {/* Primary Section Tabs */}
        <nav aria-label="Primary sections" className="mt-3 flex gap-1.5 overflow-x-auto pb-0.5">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                aria-current={isActive ? "page" : undefined}
                onClick={() => onTabChange(item.id)}
                className={`inline-flex shrink-0 items-center gap-2 rounded-lg border px-3.5 py-2 text-xs font-semibold transition ${
                  isActive
                    ? "border-sky-400/50 bg-sky-500/15 text-sky-200 shadow-sm"
                    : "border-transparent bg-transparent text-slate-300 hover:border-[#243b67] hover:bg-[#0d172c] hover:text-white"
                }`}
              >
                <Icon className="h-4 w-4" aria-hidden="true" />
                {item.label}
              </button>
            );
          })}
        </nav>
      </div>
    </header>
  );
}

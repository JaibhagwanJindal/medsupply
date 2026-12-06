import { ShieldCheck, TrendingDown } from "lucide-react";
import type { ActiveTab } from "@/components/layout/HeaderBar";
import type { DashboardKPIs } from "@/types/supply";

/**
 * Highlights shortages mitigated, wastage prevented, inventory value protected,
 * and active procurement order count.
 */
export function SupplyImpactPanel({
  kpis,
  stockoutsMitigatedCount,
  totalWastageUnitsPreventable,
  onNavigate,
}: {
  kpis: DashboardKPIs;
  stockoutsMitigatedCount: number;
  totalWastageUnitsPreventable: number;
  onNavigate: (tab: ActiveTab) => void;
}) {
  return (
    <section
      aria-labelledby="impact-summary-heading"
      className="rounded-xl border border-[#1e3156] bg-[#0d172c] p-5 lg:col-span-3"
    >
      <div className="flex items-center gap-2">
        <ShieldCheck className="h-4 w-4 text-emerald-300" aria-hidden="true" />
        <h2 id="impact-summary-heading" className="text-sm font-semibold text-white">
          Expected Supply Impact
        </h2>
      </div>
      <p className="mt-1 text-xs text-slate-400">
        Simulated outcome of executing recommended transfers & orders
      </p>

      <dl className="mt-4 space-y-2.5 text-xs">
        <div className="rounded-lg border border-[#1a2b4c] bg-[#081022] p-3">
          <dt className="text-slate-400">Urgent Shortages Mitigated</dt>
          <dd className="mt-1 text-lg font-bold text-emerald-300 tabular-nums">
            {stockoutsMitigatedCount} facility line(s)
          </dd>
        </div>
        <div className="rounded-lg border border-[#1a2b4c] bg-[#081022] p-3">
          <dt className="text-slate-400">Expiry Wastage Preventable</dt>
          <dd className="mt-1 text-lg font-bold text-amber-300 tabular-nums">
            {totalWastageUnitsPreventable.toLocaleString()} units
          </dd>
        </div>
        <div className="rounded-lg border border-[#1a2b4c] bg-[#081022] p-3">
          <dt className="text-slate-400">Estimated Value Protected</dt>
          <dd className="mt-1 text-lg font-bold text-sky-300 tabular-nums">
            ${kpis.estimatedValueProtectedUsd.toLocaleString()}
          </dd>
        </div>
        <div className="rounded-lg border border-[#1a2b4c] bg-[#081022] p-3">
          <dt className="text-slate-400">Procurement Orders Required</dt>
          <dd className="mt-1 flex items-center justify-between">
            <span className="text-lg font-bold text-white tabular-nums">
              {kpis.procurementOrdersRequired}
            </span>
            <button
              type="button"
              onClick={() => onNavigate("procurement")}
              className="inline-flex items-center gap-1 text-[11px] font-medium text-sky-300 hover:underline"
            >
              <TrendingDown className="h-3 w-3" aria-hidden="true" />
              View POs
            </button>
          </dd>
        </div>
      </dl>
    </section>
  );
}

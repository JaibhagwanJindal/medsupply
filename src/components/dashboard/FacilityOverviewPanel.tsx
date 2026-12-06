import type { FacilityOverview } from "@/types/supply";

/**
 * Displays per-facility capacity utilization, stockout status counts, and wastage exposure.
 */
export function FacilityOverviewPanel({
  facilityOverviews,
  selectedFacilityId,
}: {
  facilityOverviews: FacilityOverview[];
  selectedFacilityId: string;
}) {
  return (
    <section
      aria-labelledby="facility-overview-heading"
      className="rounded-xl border border-[#1e3156] bg-[#0d172c] p-5 lg:col-span-5"
    >
      <h2 id="facility-overview-heading" className="text-sm font-semibold text-white">
        Facility Inventory Overview
      </h2>
      <p className="text-xs text-slate-400">
        Storage utilization, risk distribution, and batch wastage exposure
      </p>

      <div className="mt-4 space-y-3">
        {facilityOverviews.map((overview) => {
          const isSelected = selectedFacilityId === overview.facility.id;
          return (
            <div
              key={overview.facility.id}
              className={`rounded-lg border p-3.5 transition ${
                isSelected
                  ? "border-sky-400/60 bg-sky-500/10"
                  : "border-[#1a2b4c] bg-[#081022]"
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="text-xs font-semibold text-white">
                    {overview.facility.name}{" "}
                    <span className="font-mono text-sky-300">({overview.facility.shortName})</span>
                  </h3>
                  <p className="text-[11px] text-slate-400">
                    {overview.facility.type} · {overview.facility.location}
                  </p>
                </div>
                <span className="rounded-md border border-[#243b67] bg-[#0d172c] px-2 py-0.5 font-mono text-[11px] text-slate-200 tabular-nums">
                  {overview.utilizationPct}% cap
                </span>
              </div>

              <div
                className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-800"
                aria-hidden="true"
              >
                <div
                  className="h-full rounded-full bg-gradient-to-r from-sky-500 to-blue-400"
                  style={{ width: `${Math.min(100, overview.utilizationPct)}%` }}
                />
              </div>

              <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                <div className="flex flex-wrap gap-2">
                  <span className="text-red-300">
                    Critical: <strong>{overview.criticalCount}</strong>
                  </span>
                  <span className="text-orange-300">
                    High: <strong>{overview.highRiskCount}</strong>
                  </span>
                  <span className="text-amber-300">
                    Mod: <strong>{overview.moderateRiskCount}</strong>
                  </span>
                  <span className="text-emerald-300">
                    Healthy: <strong>{overview.healthyCount}</strong>
                  </span>
                </div>
                <span className="text-slate-400 tabular-nums">
                  Wastage risk: {overview.potentialWastageUnits.toLocaleString()} units
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}

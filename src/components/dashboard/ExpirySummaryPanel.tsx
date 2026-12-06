import type { ActiveTab } from "@/components/layout/HeaderBar";
import type { ExpirySummaryItem } from "@/types/supply";

/**
 * Summarizes FEFO expiry risk and distinguishes naturally consumed batches
 * from genuine wastage exposure.
 */
export function ExpirySummaryPanel({
  wastageExposure,
  onNavigate,
}: {
  wastageExposure: ExpirySummaryItem[];
  onNavigate: (tab: ActiveTab) => void;
}) {
  return (
    <section
      aria-labelledby="expiry-analysis-heading"
      className="rounded-xl border border-[#1e3156] bg-[#0d172c] p-5 lg:col-span-5"
    >
      <div className="flex items-center justify-between">
        <div>
          <h2 id="expiry-analysis-heading" className="text-sm font-semibold text-white">
            FEFO Expiry & Wastage Intelligence
          </h2>
          <p className="text-xs text-slate-400">
            Projected unused units before expiry (not all expiring stock becomes waste)
          </p>
        </div>
        <button
          type="button"
          onClick={() => onNavigate("inventory")}
          className="text-xs font-medium text-sky-300 hover:underline"
        >
          Batches →
        </button>
      </div>

      <div className="mt-4 space-y-2.5">
        {wastageExposure.slice(0, 5).map((item) => (
          <div
            key={`${item.facilityId}-${item.medicineId}`}
            className="rounded-lg border border-[#1a2b4c] bg-[#081022] p-3 text-xs"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold text-white">{item.medicineName}</span>
              <span
                className={`rounded-full border px-2 py-0.5 text-[11px] font-medium tabular-nums ${
                  item.estimatedWastageQuantity > 0
                    ? "border-amber-500/40 bg-amber-500/15 text-amber-200"
                    : "border-emerald-500/40 bg-emerald-500/10 text-emerald-300"
                }`}
              >
                {item.estimatedWastageQuantity > 0
                  ? `${item.estimatedWastageQuantity} ${item.unit} wastage risk`
                  : "Consumed before expiry"}
              </span>
            </div>
            <p className="mt-1 text-[11px] text-slate-400">
              {item.facilityName} · Earliest usable expiry:{" "}
              <span className="font-mono text-slate-200">
                {item.earliestUsableExpiryDate ?? "None"}
              </span>
              {item.expiredQuantity > 0 && (
                <span className="ml-2 text-red-300">
                  ({item.expiredQuantity} expired quarantined)
                </span>
              )}
            </p>
          </div>
        ))}
      </div>
    </section>
  );
}

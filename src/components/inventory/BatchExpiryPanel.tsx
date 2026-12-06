import { Package } from "lucide-react";
import type { BatchExpiryAnalysis, ExpirySummaryItem } from "@/types/supply";

const BATCH_STATUS_BADGE: Record<BatchExpiryAnalysis["status"], string> = {
  expired: "border-red-500/50 bg-red-500/15 text-red-300",
  "wastage-risk": "border-amber-500/50 bg-amber-500/15 text-amber-200",
  "expiring-soon-consumed": "border-sky-500/40 bg-sky-500/10 text-sky-200",
  healthy: "border-emerald-500/40 bg-emerald-500/10 text-emerald-300",
};

function formatBatchStatusLabel(batch: BatchExpiryAnalysis): string {
  if (batch.status === "expired") return "Expired (Quarantined)";
  if (batch.status === "wastage-risk") return `${batch.potentialWastage} ${batch.unit} wastage risk`;
  if (batch.status === "expiring-soon-consumed") return "Expiring Soon (Used in time)";
  return "Healthy";
}

/**
 * Displays batch-level FEFO expiry diagnostics and actionable recommendations.
 */
export function BatchExpiryPanel({ expirySummary }: { expirySummary: ExpirySummaryItem | null }) {
  return (
    <section
      aria-labelledby="batch-expiry-heading"
      className="rounded-xl border border-[#1e3156] bg-[#0d172c] p-5 lg:col-span-5"
    >
      <div className="flex items-center gap-2">
        <Package className="h-4 w-4 text-amber-300" aria-hidden="true" />
        <h3 id="batch-expiry-heading" className="text-sm font-semibold text-white">
          FEFO Batch-Level Expiry Intelligence
        </h3>
      </div>
      <p className="mt-1 text-xs text-slate-400">
        Batches ordered by First Expiry, First Out (expired stock excluded from usable stock)
      </p>

      {expirySummary ? (
        <div className="mt-4 space-y-3">
          <div className="space-y-2">
            {expirySummary.batches.map((batch) => (
              <div
                key={batch.batchId}
                className="rounded-lg border border-[#1a2b4c] bg-[#081022] p-3 text-xs"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono font-semibold text-white">
                    {batch.batchId}
                    {batch.fefoRank !== null && (
                      <span className="ml-2 rounded bg-sky-500/20 px-1.5 py-0.5 text-[10px] text-sky-200">
                        FEFO #{batch.fefoRank}
                      </span>
                    )}
                  </span>
                  <span
                    className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${BATCH_STATUS_BADGE[batch.status]}`}
                  >
                    {formatBatchStatusLabel(batch)}
                  </span>
                </div>

                <div className="mt-2 grid grid-cols-3 gap-2 text-[11px] text-slate-300">
                  <div>
                    <span className="text-slate-500">Qty:</span>{" "}
                    <strong className="font-mono tabular-nums">
                      {batch.quantity.toLocaleString()}
                    </strong>
                  </div>
                  <div>
                    <span className="text-slate-500">Expiry:</span>{" "}
                    <strong className="font-mono">{batch.expiryDate}</strong>
                  </div>
                  <div>
                    <span className="text-slate-500">Days Left:</span>{" "}
                    <strong className="font-mono tabular-nums">{batch.daysUntilExpiry}d</strong>
                  </div>
                </div>

                {!batch.isExpired && (
                  <p className="mt-1.5 text-[11px] text-slate-400">
                    Est. consumed before expiry:{" "}
                    <strong className="text-slate-200">
                      {batch.estimatedUsedBeforeExpiry.toLocaleString()} {batch.unit}
                    </strong>{" "}
                    ({batch.utilizationRatePct}%)
                  </p>
                )}
              </div>
            ))}
          </div>

          {expirySummary.recommendations.length > 0 && (
            <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-100">
              <p className="font-semibold">FEFO Recommendations</p>
              <ul className="mt-1 list-disc space-y-1 pl-4 text-[11px]">
                {expirySummary.recommendations.map((rec, i) => (
                  <li key={i}>{rec}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
      ) : (
        <p className="mt-4 text-xs text-slate-400">No batch records available.</p>
      )}
    </section>
  );
}

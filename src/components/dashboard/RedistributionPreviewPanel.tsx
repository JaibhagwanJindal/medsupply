import { Check, X } from "lucide-react";
import type { ActiveTab } from "@/components/layout/HeaderBar";
import type { RedistributionProposal } from "@/types/supply";

interface RedistributionPreviewPanelProps {
  visibleProposals: RedistributionProposal[];
  approvedSet: Set<string>;
  rejectedSet: Set<string>;
  onApproveTransfer: (id: string) => void;
  onRejectTransfer: (id: string) => void;
  onNavigate: (tab: ActiveTab) => void;
}

/**
 * Shows the top ranked transfer proposals with quick simulated Approve/Reject actions.
 */
export function RedistributionPreviewPanel({
  visibleProposals,
  approvedSet,
  rejectedSet,
  onApproveTransfer,
  onRejectTransfer,
  onNavigate,
}: RedistributionPreviewPanelProps) {
  const activeTransferCount = visibleProposals.filter((p) => !rejectedSet.has(p.id)).length;

  return (
    <section
      aria-labelledby="redistribution-preview-heading"
      className="rounded-xl border border-[#1e3156] bg-[#0d172c] p-5 lg:col-span-4"
    >
      <div className="flex items-center justify-between">
        <div>
          <h2 id="redistribution-preview-heading" className="text-sm font-semibold text-white">
            Smart Redistribution Preview
          </h2>
          <p className="text-xs text-slate-400">
            Constraint-checked transfers ({activeTransferCount} active)
          </p>
        </div>
        <button
          type="button"
          onClick={() => onNavigate("redistribution")}
          className="text-xs font-medium text-sky-300 hover:underline"
        >
          Manage All →
        </button>
      </div>

      <div className="mt-4 space-y-2.5">
        {visibleProposals.length === 0 ? (
          <p className="rounded-lg border border-[#1a2b4c] bg-[#081022] p-3 text-xs text-slate-300">
            No feasible transfers available for current filters.
          </p>
        ) : (
          visibleProposals.slice(0, 3).map((proposal) => {
            const isApproved = approvedSet.has(proposal.id);
            const isRejected = rejectedSet.has(proposal.id);

            return (
              <div
                key={proposal.id}
                className="rounded-lg border border-[#1a2b4c] bg-[#081022] p-3 text-xs"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-semibold text-white">
                      {proposal.recommendedQuantity} {proposal.unit} · {proposal.medicineName}
                    </p>
                    <p className="text-[11px] text-slate-400">
                      {proposal.sourceFacilityName} → {proposal.destinationFacilityName} (
                      {proposal.transitLeadTimeDays}d)
                    </p>
                  </div>
                  <span className="font-mono text-[11px] text-emerald-300 tabular-nums">
                    {proposal.recipientDaysBefore ?? "0"}d → {proposal.recipientDaysAfter ?? "∞"}d
                  </span>
                </div>

                <div className="mt-2.5 flex items-center justify-between gap-2">
                  {isApproved ? (
                    <span className="text-[11px] font-medium text-emerald-300">
                      Approved in simulation
                    </span>
                  ) : isRejected ? (
                    <span className="text-[11px] font-medium text-slate-400">
                      Rejected in simulation
                    </span>
                  ) : (
                    <span className="text-[11px] text-sky-300">Pending review</span>
                  )}

                  <div className="flex gap-1.5">
                    <button
                      type="button"
                      onClick={() => onApproveTransfer(proposal.id)}
                      aria-label={`Approve simulated transfer ${proposal.id}`}
                      className={`inline-flex items-center gap-1 rounded border px-2 py-0.5 text-[11px] font-medium transition ${
                        isApproved
                          ? "border-emerald-400 bg-emerald-500/25 text-emerald-100"
                          : "border-emerald-500/40 bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500/20"
                      }`}
                    >
                      <Check className="h-3 w-3" aria-hidden="true" />
                      Approve
                    </button>
                    <button
                      type="button"
                      onClick={() => onRejectTransfer(proposal.id)}
                      aria-label={`Reject simulated transfer ${proposal.id}`}
                      className={`inline-flex items-center gap-1 rounded border px-2 py-0.5 text-[11px] font-medium transition ${
                        isRejected
                          ? "border-red-400 bg-red-500/25 text-red-100"
                          : "border-slate-600 bg-slate-800/70 text-slate-300 hover:border-red-400/50 hover:text-red-200"
                      }`}
                    >
                      <X className="h-3 w-3" aria-hidden="true" />
                      Reject
                    </button>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>
    </section>
  );
}

"use client";

import { useState } from "react";
import {
  ArrowRight,
  Check,
  ShieldCheck,
  Sparkles,
  Truck,
  X,
} from "lucide-react";
import { AiStatusBadge } from "@/components/shared/AiStatusBadge";
import { RiskBadge } from "@/components/shared/RiskBadge";
import type { AiAnalysisResult } from "@/lib/services/gemini";
import type { ScenarioId, SupplyIntelligenceSnapshot } from "@/types/supply";

interface RedistributionSectionProps {
  snapshot: SupplyIntelligenceSnapshot;
  selectedFacilityId: string;
  scenarioId: ScenarioId;
  demandMultiplier: number;
  approvedTransferIds: string[];
  rejectedTransferIds: string[];
  onApproveTransfer: (id: string) => void;
  onRejectTransfer: (id: string) => void;
}

export function RedistributionSection({
  snapshot,
  selectedFacilityId,
  scenarioId,
  demandMultiplier,
  approvedTransferIds,
  rejectedTransferIds,
  onApproveTransfer,
  onRejectTransfer,
}: RedistributionSectionProps) {
  const [aiExplainByProposal, setAiExplainByProposal] = useState<
    Record<string, AiAnalysisResult>
  >({});
  const [loadingId, setLoadingId] = useState<string | null>(null);
  const [errorById, setErrorById] = useState<Record<string, string>>({});

  const approvedSet = new Set(approvedTransferIds);
  const rejectedSet = new Set(rejectedTransferIds);

  const visibleProposals = snapshot.redistributionProposals.filter(
    (p) =>
      selectedFacilityId === "all" ||
      p.sourceFacilityId === selectedFacilityId ||
      p.destinationFacilityId === selectedFacilityId,
  );

  async function handleExplainProposal(proposalId: string, medicineId: string) {
    setLoadingId(proposalId);
    setErrorById((prev) => ({ ...prev, [proposalId]: "" }));
    try {
      const response = await fetch("/api/ai/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          scenarioId,
          focus: "redistribution",
          proposalId,
          medicineId,
          demandMultiplier,
          approvedTransferIds,
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        setErrorById((prev) => ({
          ...prev,
          [proposalId]: data.error ?? "Unable to generate AI rationale.",
        }));
        return;
      }
      setAiExplainByProposal((prev) => ({
        ...prev,
        [proposalId]: data as AiAnalysisResult,
      }));
    } catch {
      setErrorById((prev) => ({
        ...prev,
        [proposalId]: "Network error while requesting proposal explanation.",
      }));
    } finally {
      setLoadingId(null);
    }
  }

  return (
    <div className="space-y-5">
      <section
        aria-labelledby="redistribution-main-heading"
        className="rounded-xl border border-[#1e3156] bg-[#0d172c] p-5"
      >
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 id="redistribution-main-heading" className="text-base font-semibold text-white">
              Smart Inter-Facility Redistribution Proposals
            </h2>
            <p className="text-xs text-slate-400">
              Every proposal verifies donor safety stock, recipient demand, storage capacity, transit deadline, and FEFO batch expiry. Actions update the simulated scenario only.
            </p>
          </div>
          <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-sky-500/40 bg-sky-500/10 px-3 py-1 text-xs font-medium text-sky-200">
            <Truck className="h-3.5 w-3.5" aria-hidden="true" />
            {visibleProposals.length} feasible proposal(s)
          </span>
        </div>

        {visibleProposals.length === 0 ? (
          <p className="mt-4 rounded-lg border border-[#1a2b4c] bg-[#081022] p-4 text-xs text-slate-300">
            No feasible inter-facility redistribution transfers meet all safety and expiry constraints under the current filter/scenario. Check Procurement for external replenishment.
          </p>
        ) : (
          <div className="mt-5 space-y-4">
            {visibleProposals.map((proposal) => {
              const isApproved = approvedSet.has(proposal.id);
              const isRejected = rejectedSet.has(proposal.id);
              const aiExplanation = aiExplainByProposal[proposal.id];
              const isExplaining = loadingId === proposal.id;
              const errorText = errorById[proposal.id];

              return (
                <article
                  key={proposal.id}
                  className={`rounded-xl border p-4 transition ${
                    isApproved
                      ? "border-emerald-500/50 bg-emerald-950/15"
                      : isRejected
                        ? "border-slate-700 bg-[#081022]/60 opacity-75"
                        : "border-[#1e3156] bg-[#081022]"
                  }`}
                >
                  {/* Header row */}
                  <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-[11px] text-slate-400">{proposal.id}</span>
                        <h3 className="text-sm font-bold text-white">
                          {proposal.medicineName} ({proposal.recommendedQuantity.toLocaleString()}{" "}
                          {proposal.unit})
                        </h3>
                        <span
                          className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase ${
                            proposal.priority === "critical"
                              ? "border-red-500/40 bg-red-500/15 text-red-300"
                              : proposal.priority === "high"
                                ? "border-orange-500/40 bg-orange-500/15 text-orange-300"
                                : "border-amber-500/40 bg-amber-500/15 text-amber-200"
                          }`}
                        >
                          {proposal.priority} priority
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 text-xs text-slate-300">
                        <span className="font-medium text-sky-300">
                          {proposal.sourceFacilityName}
                        </span>
                        <ArrowRight className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
                        <span className="font-medium text-emerald-300">
                          {proposal.destinationFacilityName}
                        </span>
                        <span className="text-slate-500">·</span>
                        <span>
                          Transit: <strong>{proposal.transitLeadTimeDays}d</strong> (Est. arrival{" "}
                          <span className="font-mono">{proposal.estimatedArrivalDate}</span>)
                        </span>
                      </div>
                    </div>

                    {/* Simulation Action Buttons */}
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleExplainProposal(proposal.id, proposal.medicineId)}
                        disabled={isExplaining}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-purple-500/40 bg-purple-500/15 px-2.5 py-1.5 text-xs font-medium text-purple-200 hover:bg-purple-500/25 disabled:opacity-60"
                      >
                        <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                        {isExplaining ? "Explaining..." : "Explain Decision"}
                      </button>

                      <button
                        type="button"
                        onClick={() => onApproveTransfer(proposal.id)}
                        className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
                          isApproved
                            ? "border-emerald-400 bg-emerald-500/25 text-emerald-100"
                            : "border-emerald-500/40 bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500/20"
                        }`}
                      >
                        <Check className="h-3.5 w-3.5" aria-hidden="true" />
                        {isApproved ? "Approved (Simulated)" : "Approve (Simulate)"}
                      </button>

                      <button
                        type="button"
                        onClick={() => onRejectTransfer(proposal.id)}
                        className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
                          isRejected
                            ? "border-red-400 bg-red-500/25 text-red-100"
                            : "border-slate-600 bg-slate-800/70 text-slate-300 hover:border-red-400/50 hover:text-red-200"
                        }`}
                      >
                        <X className="h-3.5 w-3.5" aria-hidden="true" />
                        {isRejected ? "Rejected" : "Reject"}
                      </button>
                    </div>
                  </div>

                  {/* Impact Comparison Cards */}
                  <div className="mt-4 grid gap-3 sm:grid-cols-3 text-xs">
                    <div className="rounded-lg border border-[#1a2b4c] bg-[#0d172c] p-3">
                      <p className="text-[11px] text-slate-400">Recipient Runway Impact</p>
                      <div className="mt-1 flex items-center gap-2">
                        <RiskBadge level={proposal.recipientRiskBefore} />
                        <ArrowRight className="h-3 w-3 text-slate-500" aria-hidden="true" />
                        <RiskBadge level={proposal.recipientRiskAfter} />
                      </div>
                      <p className="mt-1.5 font-mono text-[11px] text-slate-200 tabular-nums">
                        {proposal.recipientDaysBefore ?? "0"}d →{" "}
                        <strong className="text-emerald-300">
                          {proposal.recipientDaysAfter ?? "∞"}d
                        </strong>{" "}
                        ({proposal.recipientStockBefore} → {proposal.recipientStockAfter}{" "}
                        {proposal.unit})
                      </p>
                    </div>

                    <div className="rounded-lg border border-[#1a2b4c] bg-[#0d172c] p-3">
                      <p className="text-[11px] text-slate-400">Donor Safety Cushion</p>
                      <p className="mt-1 font-mono text-sm font-semibold text-sky-300 tabular-nums">
                        {proposal.donorStockAfter.toLocaleString()} {proposal.unit} left
                      </p>
                      <p className="mt-1 text-[11px] text-slate-400 tabular-nums">
                        Safety floor: {proposal.donorSafetyStock.toLocaleString()} ·{" "}
                        {proposal.donorDaysAfter ?? "∞"}d remaining
                      </p>
                    </div>

                    <div className="rounded-lg border border-[#1a2b4c] bg-[#0d172c] p-3">
                      <p className="text-[11px] text-slate-400">FEFO & Wastage Saved</p>
                      <p className="mt-1 font-mono text-sm font-semibold text-amber-300 tabular-nums">
                        {proposal.wastagePreventedUnits.toLocaleString()} {proposal.unit} saved
                      </p>
                      <p className="mt-1 text-[11px] text-slate-400">
                        Batch(es): <span className="font-mono">{proposal.batchIdsUsed.join(", ")}</span>
                      </p>
                    </div>
                  </div>

                  {/* Deterministic Explanation */}
                  <p className="mt-3 text-xs leading-relaxed text-slate-300">
                    {proposal.explanation}
                  </p>

                  {/* Constraint Verification Badges */}
                  <div className="mt-3 flex flex-wrap gap-2">
                    {proposal.checks.map((check) => (
                      <span
                        key={check.name}
                        title={check.detail}
                        className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[11px] ${
                          check.passed
                            ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-200"
                            : "border-red-500/30 bg-red-500/10 text-red-200"
                        }`}
                      >
                        <ShieldCheck className="h-3 w-3" aria-hidden="true" />
                        {check.name}
                      </span>
                    ))}
                  </div>

                  {errorText && (
                    <p role="alert" className="mt-2 text-xs text-red-300">
                      {errorText}
                    </p>
                  )}

                  {aiExplanation && (
                    <div className="mt-3 rounded-lg border border-purple-500/35 bg-purple-950/20 p-3 text-xs">
                      <AiStatusBadge result={aiExplanation} />
                      <p className="mt-1.5 text-slate-200">{aiExplanation.analysis.summary}</p>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}

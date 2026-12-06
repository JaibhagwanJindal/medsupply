"use client";

import { useState } from "react";
import { RefreshCw, Sparkles } from "lucide-react";
import { AiStatusBadge } from "@/components/shared/AiStatusBadge";
import type { AiAnalysisResult } from "@/lib/services/gemini";
import type { AiAnalyzeRequest } from "@/lib/validation/schemas";
import type { DeterministicDecisionSummary, ScenarioId } from "@/types/supply";

interface AiDecisionCardProps {
  scenarioId: ScenarioId;
  facilityId: string;
  demandMultiplier: number;
  approvedTransferIds: string[];
  deterministicSummary: DeterministicDecisionSummary;
}

const FOCUS_OPTIONS: { value: AiAnalyzeRequest["focus"]; label: string }[] = [
  { value: "executive-summary", label: "Executive Summary" },
  { value: "stockout-risk", label: "Stockout Risk" },
  { value: "redistribution", label: "Redistribution Rationale" },
  { value: "expiry-risk", label: "Expiry & Wastage" },
  { value: "procurement", label: "Procurement Plan" },
];

/**
 * Interactive AI Decision Centre that requests grounded explanations from `/api/ai/analyze`
 * and clearly distinguishes live Gemini output from deterministic fallback explanations.
 */
export function AiDecisionCard({
  scenarioId,
  facilityId,
  demandMultiplier,
  approvedTransferIds,
  deterministicSummary,
}: AiDecisionCardProps) {
  const [focus, setFocus] = useState<AiAnalyzeRequest["focus"]>("executive-summary");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<AiAnalysisResult | null>(null);

  async function handleAnalyze(selectedFocus: AiAnalyzeRequest["focus"] = focus) {
    setLoading(true);
    setError(null);
    try {
      const response = await fetch("/api/ai/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          scenarioId,
          focus: selectedFocus,
          facilityId: facilityId === "all" ? undefined : facilityId,
          demandMultiplier,
          approvedTransferIds,
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        setError(data.error ?? "Unable to generate analysis.");
        return;
      }
      setResult(data as AiAnalysisResult);
    } catch {
      setError("Network error while requesting AI analysis.");
    } finally {
      setLoading(false);
    }
  }

  const activeAnalysis = result?.analysis;

  return (
    <section
      aria-labelledby="ai-decision-heading"
      className="rounded-xl border border-purple-500/30 bg-[#0d172c] p-5"
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-purple-400/40 bg-purple-500/15 text-purple-300">
            <Sparkles className="h-4 w-4" aria-hidden="true" />
          </div>
          <div>
            <h2 id="ai-decision-heading" className="text-sm font-semibold text-white">
              AI Decision Centre
            </h2>
            <p className="text-xs text-slate-400">
              Grounded explanations backed strictly by deterministic calculations
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="AI analysis focus"
            value={focus}
            onChange={(e) => setFocus(e.target.value as AiAnalyzeRequest["focus"])}
            className="rounded-lg border border-[#243b67] bg-[#081022] px-2.5 py-1.5 text-xs text-slate-100"
          >
            {FOCUS_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => handleAnalyze(focus)}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-lg border border-purple-400/50 bg-purple-500/20 px-3 py-1.5 text-xs font-semibold text-purple-100 transition hover:bg-purple-500/30 disabled:opacity-60"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} aria-hidden="true" />
            {loading ? "Analyzing..." : "Generate Explanation"}
          </button>
        </div>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
        {result ? (
          <AiStatusBadge result={result} />
        ) : (
          <span className="inline-flex items-center gap-1 rounded-full border border-slate-600/60 bg-slate-800/60 px-2.5 py-0.5 text-slate-300">
            Showing deterministic summary · Click Generate Explanation to invoke AI service
          </span>
        )}
      </div>

      {error && (
        <div
          role="alert"
          className="mt-3 rounded-lg border border-red-500/40 bg-red-500/10 px-3 py-2 text-xs text-red-200"
        >
          {error}
        </div>
      )}

      {activeAnalysis ? (
        <div className="mt-4 space-y-3 text-xs leading-relaxed">
          <p className="rounded-lg border border-[#1e3156] bg-[#081022] p-3 text-sm font-medium text-slate-100">
            {activeAnalysis.summary}
          </p>
          <div className="grid gap-3 md:grid-cols-2">
            <div className="rounded-lg border border-[#1e3156] bg-[#081022]/80 p-3">
              <h3 className="font-semibold text-sky-300">Key Analytical Drivers</h3>
              <ul className="mt-1.5 list-disc space-y-1 pl-4 text-slate-300">
                {activeAnalysis.keyDrivers.map((item, idx) => (
                  <li key={idx}>{item}</li>
                ))}
              </ul>
            </div>
            <div className="rounded-lg border border-[#1e3156] bg-[#081022]/80 p-3">
              <h3 className="font-semibold text-emerald-300">Recommended Actions</h3>
              <ul className="mt-1.5 list-disc space-y-1 pl-4 text-slate-300">
                {activeAnalysis.recommendedActions.map((item, idx) => (
                  <li key={idx}>{item}</li>
                ))}
              </ul>
            </div>
          </div>
          <p className="text-[11px] text-slate-400">{activeAnalysis.riskNote}</p>
        </div>
      ) : (
        <div className="mt-4 space-y-3 text-xs leading-relaxed">
          <p className="rounded-lg border border-[#1e3156] bg-[#081022] p-3 text-sm font-medium text-slate-100">
            {deterministicSummary.headline}
          </p>
          <div className="grid gap-3 md:grid-cols-2">
            <div className="rounded-lg border border-[#1e3156] bg-[#081022]/80 p-3">
              <h3 className="font-semibold text-red-300">Immediate Stockout Signals</h3>
              <ul className="mt-1.5 list-disc space-y-1 pl-4 text-slate-300">
                {deterministicSummary.topRisks.length > 0 ? (
                  deterministicSummary.topRisks.map((r, i) => <li key={i}>{r}</li>)
                ) : (
                  <li>No immediate (&lt;7 day) stockout risks detected under current scenario.</li>
                )}
              </ul>
            </div>
            <div className="rounded-lg border border-[#1e3156] bg-[#081022]/80 p-3">
              <h3 className="font-semibold text-emerald-300">Top Engine Recommendations</h3>
              <ul className="mt-1.5 list-disc space-y-1 pl-4 text-slate-300">
                {[...deterministicSummary.topTransfers.slice(0, 2), ...deterministicSummary.topProcurements.slice(0, 2)].map(
                  (act, i) => (
                    <li key={i}>{act}</li>
                  ),
                )}
              </ul>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

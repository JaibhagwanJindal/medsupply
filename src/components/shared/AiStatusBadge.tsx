import { AlertCircle, CheckCircle2 } from "lucide-react";
import type { AiAnalysisResult } from "@/lib/services/gemini";

/**
 * Displays whether an AI analysis came from live Google Gemini or the
 * deterministic calculation fallback.
 */
export function AiStatusBadge({ result }: { result: AiAnalysisResult }) {
  if (result.source === "gemini") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/40 bg-emerald-500/10 px-2.5 py-0.5 text-xs text-emerald-300">
        <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
        Live Gemini ({result.model})
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-1 rounded-full border border-amber-500/40 bg-amber-500/10 px-2.5 py-0.5 text-xs text-amber-200">
      <AlertCircle className="h-3 w-3" aria-hidden="true" />
      Deterministic Fallback · {result.fallbackReason ?? "Gemini unavailable"}
    </span>
  );
}

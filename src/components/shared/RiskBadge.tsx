import type { ProcurementPriority, RiskLevel } from "@/types/supply";

const RISK_STYLES: Record<RiskLevel, { label: string; classes: string }> = {
  critical: {
    label: "Critical",
    classes: "bg-red-500/15 text-red-300 border-red-500/40",
  },
  high: {
    label: "High Risk",
    classes: "bg-orange-500/15 text-orange-300 border-orange-500/40",
  },
  moderate: {
    label: "Moderate",
    classes: "bg-amber-500/15 text-amber-300 border-amber-500/40",
  },
  healthy: {
    label: "Healthy",
    classes: "bg-emerald-500/15 text-emerald-300 border-emerald-500/40",
  },
};

export function RiskBadge({ level }: { level: RiskLevel }) {
  const style = RISK_STYLES[level];
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium ${style.classes}`}
    >
      <span
        aria-hidden="true"
        className={`h-1.5 w-1.5 rounded-full ${
          level === "critical"
            ? "bg-red-400"
            : level === "high"
              ? "bg-orange-400"
              : level === "moderate"
                ? "bg-amber-400"
                : "bg-emerald-400"
        }`}
      />
      {style.label}
    </span>
  );
}

const PRIORITY_STYLES: Record<ProcurementPriority, { label: string; classes: string }> = {
  critical: {
    label: "Critical",
    classes: "bg-red-500/15 text-red-300 border-red-500/40",
  },
  high: {
    label: "High",
    classes: "bg-orange-500/15 text-orange-300 border-orange-500/40",
  },
  medium: {
    label: "Medium",
    classes: "bg-amber-500/15 text-amber-300 border-amber-500/40",
  },
  low: {
    label: "Low",
    classes: "bg-sky-500/15 text-sky-300 border-sky-500/40",
  },
};

export function PriorityBadge({ priority }: { priority: ProcurementPriority }) {
  const style = PRIORITY_STYLES[priority];
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${style.classes}`}
    >
      {style.label}
    </span>
  );
}

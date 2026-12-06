import type { LucideIcon } from "lucide-react";

export type KpiAccent = "blue" | "red" | "amber" | "emerald" | "purple";

const ACCENT_MAP: Record<KpiAccent, { iconBg: string; iconText: string; borderHover: string }> = {
  blue: {
    iconBg: "bg-sky-500/15 border-sky-500/30",
    iconText: "text-sky-300",
    borderHover: "hover:border-sky-500/40",
  },
  red: {
    iconBg: "bg-red-500/15 border-red-500/30",
    iconText: "text-red-300",
    borderHover: "hover:border-red-500/40",
  },
  amber: {
    iconBg: "bg-amber-500/15 border-amber-500/30",
    iconText: "text-amber-300",
    borderHover: "hover:border-amber-500/40",
  },
  emerald: {
    iconBg: "bg-emerald-500/15 border-emerald-500/30",
    iconText: "text-emerald-300",
    borderHover: "hover:border-emerald-500/40",
  },
  purple: {
    iconBg: "bg-purple-500/15 border-purple-500/30",
    iconText: "text-purple-300",
    borderHover: "hover:border-purple-500/40",
  },
};

export function KpiCard({
  label,
  value,
  subtext,
  icon: Icon,
  accent,
}: {
  label: string;
  value: string | number;
  subtext: string;
  icon: LucideIcon;
  accent: KpiAccent;
}) {
  const styles = ACCENT_MAP[accent];
  return (
    <div
      className={`rounded-xl border border-[#1e3156] bg-[#0d172c] p-4 transition-colors ${styles.borderHover}`}
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-medium uppercase tracking-wider text-slate-400">{label}</p>
          <p className="mt-1.5 text-2xl font-bold tracking-tight text-white tabular-nums">
            {value}
          </p>
        </div>
        <div
          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border ${styles.iconBg}`}
        >
          <Icon className={`h-4.5 w-4.5 ${styles.iconText}`} aria-hidden="true" />
        </div>
      </div>
      <p className="mt-2 text-xs text-slate-300">{subtext}</p>
    </div>
  );
}

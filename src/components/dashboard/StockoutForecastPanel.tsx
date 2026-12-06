"use client";

import { useMemo } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { ActiveTab } from "@/components/layout/HeaderBar";
import { RiskBadge } from "@/components/shared/RiskBadge";
import type { Medicine, StockoutAssessment } from "@/types/supply";

const BAR_COLORS: Record<string, string> = {
  critical: "#ef4444",
  high: "#f97316",
  moderate: "#f59e0b",
  healthy: "#10b981",
};

interface StockoutForecastPanelProps {
  medicines: Medicine[];
  visibleAssessments: StockoutAssessment[];
  onNavigate: (tab: ActiveTab) => void;
}

/**
 * Displays the Predictive Stockout Forecast bar chart and immediate risk queue.
 */
export function StockoutForecastPanel({
  medicines,
  visibleAssessments,
  onNavigate,
}: StockoutForecastPanelProps) {
  const { urgentLines, chartData } = useMemo(() => {
    const urgent: StockoutAssessment[] = [];
    const minByMedicine = new Map<string, StockoutAssessment>();

    for (const assessment of visibleAssessments) {
      if (assessment.riskLevel !== "healthy") {
        urgent.push(assessment);
      }
      const existing = minByMedicine.get(assessment.medicineId);
      if (
        !existing ||
        (assessment.daysRemaining ?? 999) < (existing.daysRemaining ?? 999)
      ) {
        minByMedicine.set(assessment.medicineId, assessment);
      }
    }

    urgent.sort((a, b) => (a.daysRemaining ?? 999) - (b.daysRemaining ?? 999));

    const chart = medicines.map((med) => {
      const minLine = minByMedicine.get(med.id);
      const days = minLine?.daysRemaining ?? 30;
      return {
        medicine: med.name.split(" ")[0],
        fullName: med.name,
        facility: minLine?.facilityName ?? "N/A",
        daysRemaining: Math.min(35, days),
        actualDays: minLine?.daysRemaining ?? null,
        riskLevel: minLine?.riskLevel ?? "healthy",
      };
    });

    return { urgentLines: urgent, chartData: chart };
  }, [medicines, visibleAssessments]);

  return (
    <section
      aria-labelledby="stockout-forecast-heading"
      className="rounded-xl border border-[#1e3156] bg-[#0d172c] p-5 lg:col-span-7"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 id="stockout-forecast-heading" className="text-sm font-semibold text-white">
            Predictive Stockout Forecast
          </h2>
          <p className="text-xs text-slate-400">
            Lowest days of net stock remaining per medicine (capped at 35d for scale)
          </p>
        </div>
        <button
          type="button"
          onClick={() => onNavigate("inventory")}
          className="text-xs font-medium text-sky-300 hover:text-sky-200 hover:underline"
        >
          Open Full Forecast →
        </button>
      </div>

      <div
        className="mt-4 h-60 w-full"
        role="img"
        aria-label="Bar chart showing minimum days of stock remaining for each medicine across selected facilities"
      >
        <ResponsiveContainer
          width="100%"
          height="100%"
          minWidth={260}
          minHeight={220}
          initialDimension={{ width: 600, height: 220 }}
        >
          <BarChart data={chartData} margin={{ top: 8, right: 12, left: -12, bottom: 4 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#1e3156" vertical={false} />
            <XAxis
              dataKey="medicine"
              tick={{ fill: "#94a3b8", fontSize: 11 }}
              axisLine={{ stroke: "#1e3156" }}
              tickLine={false}
            />
            <YAxis
              tick={{ fill: "#94a3b8", fontSize: 11 }}
              axisLine={{ stroke: "#1e3156" }}
              tickLine={false}
              unit="d"
            />
            <Tooltip
              cursor={{ fill: "rgba(56, 189, 248, 0.08)" }}
              contentStyle={{
                backgroundColor: "#081022",
                borderColor: "#243b67",
                borderRadius: "8px",
                fontSize: "12px",
                color: "#f1f5f9",
              }}
              formatter={(_value, _name, item) => {
                const payload = item.payload as (typeof chartData)[number];
                return [
                  `${payload.actualDays ?? "No consumption"} days (${payload.facility})`,
                  payload.fullName,
                ];
              }}
            />
            <ReferenceLine y={3} stroke="#ef4444" strokeDasharray="4 4" />
            <ReferenceLine y={7} stroke="#f59e0b" strokeDasharray="4 4" />
            <Bar dataKey="daysRemaining" radius={[5, 5, 0, 0]}>
              {chartData.map((entry, idx) => (
                <Cell key={idx} fill={BAR_COLORS[entry.riskLevel] ?? "#38bdf8"} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>

      <div className="mt-4 space-y-2">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
          Immediate Attention Queue ({urgentLines.length})
        </h3>
        {urgentLines.length === 0 ? (
          <p className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs text-emerald-200">
            All facility-medicine lines currently exceed the 14-day risk threshold.
          </p>
        ) : (
          <div className="divide-y divide-[#1a2b4c] rounded-lg border border-[#1a2b4c] bg-[#081022]">
            {urgentLines.slice(0, 5).map((item) => (
              <div
                key={`${item.facilityId}-${item.medicineId}`}
                className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-xs"
              >
                <div>
                  <span className="font-semibold text-white">{item.medicineName}</span>
                  <span className="mx-1.5 text-slate-500">·</span>
                  <span className="text-slate-300">{item.facilityName}</span>
                </div>
                <div className="flex items-center gap-3">
                  <span className="font-mono text-slate-300 tabular-nums">
                    {item.netAvailableStock.toLocaleString()} {item.unit} ·{" "}
                    <strong className="text-white">{item.daysRemaining ?? "∞"}d</strong>
                  </span>
                  <RiskBadge level={item.riskLevel} />
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

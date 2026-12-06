"use client";

import { Calendar } from "lucide-react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { StockoutAssessment } from "@/types/supply";

export type ForecastHorizon = 7 | 14 | 30;

/**
 * Interactive 7/14/30-day stock depletion chart with reorder and safety stock thresholds.
 */
export function DepletionForecastChart({
  item,
  horizon,
  onHorizonChange,
}: {
  item: StockoutAssessment;
  horizon: ForecastHorizon;
  onHorizonChange: (h: ForecastHorizon) => void;
}) {
  const forecastSeries =
    horizon === 7 ? item.forecast7d : horizon === 14 ? item.forecast14d : item.forecast30d;

  return (
    <section
      aria-labelledby="depletion-chart-heading"
      className="rounded-xl border border-[#1e3156] bg-[#0d172c] p-5 lg:col-span-7"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 id="depletion-chart-heading" className="text-sm font-semibold text-white">
            Simulated Stock Depletion Forecast: {item.medicineName}
          </h3>
          <p className="text-xs text-slate-400">
            {item.facilityName} · Daily usage{" "}
            <strong className="text-slate-200">{item.averageDailyConsumption}</strong> {item.unit}
            /day · Expected runout (simulated):{" "}
            <strong className="font-mono text-amber-300">
              {item.predictedStockoutDate ?? "Beyond active demand"}
            </strong>
          </p>
        </div>

        <div className="inline-flex rounded-lg border border-[#243b67] bg-[#081022] p-0.5 text-xs">
          {([7, 14, 30] as ForecastHorizon[]).map((h) => (
            <button
              key={h}
              type="button"
              onClick={() => onHorizonChange(h)}
              className={`rounded-md px-2.5 py-1 font-medium transition ${
                horizon === h ? "bg-sky-500/25 text-sky-200" : "text-slate-400 hover:text-white"
              }`}
            >
              {h}d
            </button>
          ))}
        </div>
      </div>

      <div
        className="mt-4 h-64 w-full"
        role="img"
        aria-label={`Simulated ${horizon}-day stock depletion chart for ${item.medicineName} at ${item.facilityName}`}
      >
        <ResponsiveContainer
          width="100%"
          height="100%"
          minWidth={260}
          minHeight={230}
          initialDimension={{ width: 600, height: 230 }}
        >
          <AreaChart data={forecastSeries} margin={{ top: 10, right: 12, left: -4, bottom: 4 }}>
            <defs>
              <linearGradient id="stockGradient" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#38bdf8" stopOpacity={0.35} />
                <stop offset="95%" stopColor="#38bdf8" stopOpacity={0.02} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="#1e3156" vertical={false} />
            <XAxis
              dataKey="day"
              tickFormatter={(d) => `D+${d}`}
              tick={{ fill: "#94a3b8", fontSize: 11 }}
              axisLine={{ stroke: "#1e3156" }}
            />
            <YAxis tick={{ fill: "#94a3b8", fontSize: 11 }} axisLine={{ stroke: "#1e3156" }} />
            <Tooltip
              contentStyle={{
                backgroundColor: "#081022",
                borderColor: "#243b67",
                borderRadius: "8px",
                fontSize: "12px",
                color: "#f1f5f9",
              }}
              labelFormatter={(day) => `Day +${day}`}
            />
            <ReferenceLine
              y={item.reorderLevel}
              stroke="#f59e0b"
              strokeDasharray="4 4"
              label={{ value: "Reorder", fill: "#fbbf24", fontSize: 10, position: "right" }}
            />
            <ReferenceLine
              y={item.safetyStock}
              stroke="#ef4444"
              strokeDasharray="4 4"
              label={{ value: "Safety", fill: "#f87171", fontSize: 10, position: "right" }}
            />
            <Area
              type="monotone"
              dataKey="projectedStock"
              name="Projected Stock (with incoming)"
              stroke="#38bdf8"
              strokeWidth={2}
              fill="url(#stockGradient)"
            />
            <Area
              type="monotone"
              dataKey="baselineNoIncomingStock"
              name="Without Incoming"
              stroke="#94a3b8"
              strokeDasharray="3 3"
              fill="transparent"
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>

      {item.confirmedIncomingStock > 0 && (
        <p className="mt-2 flex items-center gap-1.5 text-xs text-sky-300">
          <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
          Confirmed incoming order of {item.confirmedIncomingStock.toLocaleString()} {item.unit}{" "}
          expected in {item.incomingEtaDays} day(s).
        </p>
      )}
    </section>
  );
}

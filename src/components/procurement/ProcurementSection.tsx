"use client";

import { Check, ShoppingCart, X } from "lucide-react";
import { PriorityBadge } from "@/components/shared/RiskBadge";
import type { SupplyIntelligenceSnapshot } from "@/types/supply";

interface ProcurementSectionProps {
  snapshot: SupplyIntelligenceSnapshot;
  selectedFacilityId: string;
  acceptedProcurementIds: string[];
  dismissedProcurementIds: string[];
  onAcceptProcurement: (id: string) => void;
  onDismissProcurement: (id: string) => void;
}

export function ProcurementSection({
  snapshot,
  selectedFacilityId,
  acceptedProcurementIds,
  dismissedProcurementIds,
  onAcceptProcurement,
  onDismissProcurement,
}: ProcurementSectionProps) {
  const acceptedSet = new Set(acceptedProcurementIds);
  const dismissedSet = new Set(dismissedProcurementIds);

  const visibleOrders = snapshot.procurementRecommendations.filter(
    (o) => selectedFacilityId === "all" || o.facilityId === selectedFacilityId,
  );

  const totalEstimatedSpend = visibleOrders
    .filter((o) => !dismissedSet.has(o.id))
    .reduce((sum, o) => sum + o.estimatedCostUsd, 0);

  return (
    <div className="space-y-5">
      <section
        aria-labelledby="procurement-heading"
        className="rounded-xl border border-[#1e3156] bg-[#0d172c] p-5"
      >
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 id="procurement-heading" className="text-base font-semibold text-white">
              Procurement Intelligence & Replenishment Schedule
            </h2>
            <p className="text-xs text-slate-400">
              Calculated from lead-time demand + 14-day planning horizon + safety stock − net stock − confirmed incoming orders (respecting supplier MOQ). Simulated orders only.
            </p>
          </div>
          <div className="flex items-center gap-2 rounded-lg border border-[#243b67] bg-[#081022] px-3 py-1.5 text-xs">
            <ShoppingCart className="h-3.5 w-3.5 text-sky-300" aria-hidden="true" />
            <span className="text-slate-300">Active Plan Est.:</span>
            <strong className="font-mono text-white tabular-nums">
              ${totalEstimatedSpend.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </strong>
          </div>
        </div>

        <div className="mt-4 overflow-x-auto rounded-lg border border-[#1a2b4c]">
          <table className="w-full border-collapse text-left text-xs">
            <thead className="bg-[#081022] text-[11px] uppercase tracking-wider text-slate-400">
              <tr>
                <th scope="col" className="px-3 py-2.5">Medicine</th>
                <th scope="col" className="px-3 py-2.5">Facility</th>
                <th scope="col" className="px-3 py-2.5 text-right">Net + Incoming</th>
                <th scope="col" className="px-3 py-2.5 text-right">Window Demand</th>
                <th scope="col" className="px-3 py-2.5 text-right">Suggested Order</th>
                <th scope="col" className="px-3 py-2.5 text-right">Lead Time</th>
                <th scope="col" className="px-3 py-2.5">Order By</th>
                <th scope="col" className="px-3 py-2.5">Priority</th>
                <th scope="col" className="px-3 py-2.5 text-right">Est. Cost</th>
                <th scope="col" className="px-3 py-2.5 text-right">Simulate</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1a2b4c]">
              {visibleOrders.length === 0 ? (
                <tr>
                  <td colSpan={10} className="px-4 py-6 text-center text-slate-400">
                    No replenishment orders needed under the current scenario and approved transfers.
                  </td>
                </tr>
              ) : (
                visibleOrders.map((order) => {
                  const isAccepted = acceptedSet.has(order.id);
                  const isDismissed = dismissedSet.has(order.id);

                  return (
                    <tr
                      key={order.id}
                      className={`transition ${
                        isAccepted
                          ? "bg-emerald-950/20"
                          : isDismissed
                            ? "bg-[#081022]/50 opacity-60"
                            : "bg-[#0d172c] hover:bg-[#12203b]"
                      }`}
                    >
                      <td className="px-3 py-3">
                        <p className="font-semibold text-white">{order.medicineName}</p>
                        <p className="text-[11px] text-slate-400">{order.category}</p>
                      </td>
                      <td className="px-3 py-3 text-slate-300">{order.facilityName}</td>
                      <td className="px-3 py-3 text-right font-mono text-slate-200 tabular-nums">
                        {order.netAvailableStock.toLocaleString()} +{" "}
                        <span className="text-sky-300">
                          {order.confirmedIncomingStock.toLocaleString()}
                        </span>
                      </td>
                      <td className="px-3 py-3 text-right font-mono text-slate-300 tabular-nums">
                        {order.forecastDemandDuringWindow.toLocaleString()} {order.unit}
                      </td>
                      <td className="px-3 py-3 text-right">
                        <span className="font-mono font-bold text-white tabular-nums">
                          {order.suggestedOrderQuantity.toLocaleString()} {order.unit}
                        </span>
                        {order.suggestedOrderQuantity > order.rawShortfall && (
                          <span className="block text-[10px] text-amber-300">
                            MOQ {order.minOrderQuantity.toLocaleString()}
                          </span>
                        )}
                      </td>
                      <td className="px-3 py-3 text-right font-mono text-slate-300 tabular-nums">
                        {order.effectiveLeadTimeDays}d
                      </td>
                      <td className="px-3 py-3 font-mono text-slate-200">
                        {order.recommendedOrderDate}
                      </td>
                      <td className="px-3 py-3">
                        <PriorityBadge priority={order.priority} />
                      </td>
                      <td className="px-3 py-3 text-right font-mono text-slate-200 tabular-nums">
                        ${order.estimatedCostUsd.toFixed(2)}
                      </td>
                      <td className="px-3 py-3 text-right">
                        <div className="inline-flex gap-1">
                          <button
                            type="button"
                            onClick={() => onAcceptProcurement(order.id)}
                            aria-label={`Simulate accepting procurement order ${order.id}`}
                            className={`inline-flex items-center gap-1 rounded border px-2 py-1 text-[11px] font-medium ${
                              isAccepted
                                ? "border-emerald-400 bg-emerald-500/25 text-emerald-100"
                                : "border-emerald-500/40 bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500/20"
                            }`}
                          >
                            <Check className="h-3 w-3" aria-hidden="true" />
                            {isAccepted ? "Accepted" : "Accept"}
                          </button>
                          <button
                            type="button"
                            onClick={() => onDismissProcurement(order.id)}
                            aria-label={`Simulate dismissing procurement order ${order.id}`}
                            className={`inline-flex items-center gap-1 rounded border px-2 py-1 text-[11px] font-medium ${
                              isDismissed
                                ? "border-red-400 bg-red-500/25 text-red-100"
                                : "border-slate-600 bg-slate-800/70 text-slate-300 hover:border-red-400/50"
                            }`}
                          >
                            <X className="h-3 w-3" aria-hidden="true" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Explanations list */}
        {visibleOrders.length > 0 && (
          <div className="mt-5 space-y-2">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Calculation Basis (Top Orders)
            </h3>
            <div className="grid gap-2.5 md:grid-cols-2">
              {visibleOrders.slice(0, 4).map((o) => (
                <div
                  key={o.id}
                  className="rounded-lg border border-[#1a2b4c] bg-[#081022] p-3 text-xs text-slate-300"
                >
                  <p className="font-semibold text-white">
                    {o.medicineName} · {o.facilityName}
                  </p>
                  <p className="mt-1 text-[11px] leading-relaxed">{o.explanation}</p>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>
    </div>
  );
}

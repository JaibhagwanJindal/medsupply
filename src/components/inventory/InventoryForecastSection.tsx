"use client";

import { useMemo, useState } from "react";
import { ArrowUpDown, Search } from "lucide-react";
import { BatchExpiryPanel } from "@/components/inventory/BatchExpiryPanel";
import {
  DepletionForecastChart,
  type ForecastHorizon,
} from "@/components/inventory/DepletionForecastChart";
import { RiskBadge } from "@/components/shared/RiskBadge";
import type { RiskLevel, SupplyIntelligenceSnapshot } from "@/types/supply";

interface InventoryForecastSectionProps {
  snapshot: SupplyIntelligenceSnapshot;
  selectedFacilityId: string;
}

type SortKey = "daysRemaining" | "medicineName" | "netAvailableStock";

/**
 * Searchable, filterable, sortable medicine inventory matrix paired with
 * 7/14/30-day depletion forecasts and batch-level FEFO expiry intelligence.
 */
export function InventoryForecastSection({
  snapshot,
  selectedFacilityId,
}: InventoryForecastSectionProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [riskFilter, setRiskFilter] = useState<RiskLevel | "all">("all");
  const [sortKey, setSortKey] = useState<SortKey>("daysRemaining");
  const [sortAsc, setSortAsc] = useState(true);
  const [horizon, setHorizon] = useState<ForecastHorizon>(14);
  const [selectedPairKey, setSelectedPairKey] = useState<string | null>(null);

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return snapshot.stockoutAssessments
      .filter((item) => {
        if (selectedFacilityId !== "all" && item.facilityId !== selectedFacilityId) {
          return false;
        }
        if (riskFilter !== "all" && item.riskLevel !== riskFilter) {
          return false;
        }
        if (!q) {
          return true;
        }
        return (
          item.medicineName.toLowerCase().includes(q) ||
          item.medicineId.toLowerCase().includes(q) ||
          item.category.toLowerCase().includes(q) ||
          item.facilityName.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        const cmp =
          sortKey === "daysRemaining"
            ? (a.daysRemaining ?? 9999) - (b.daysRemaining ?? 9999)
            : sortKey === "netAvailableStock"
              ? a.netAvailableStock - b.netAvailableStock
              : a.medicineName.localeCompare(b.medicineName);
        return sortAsc ? cmp : -cmp;
      });
  }, [snapshot.stockoutAssessments, selectedFacilityId, riskFilter, searchQuery, sortKey, sortAsc]);

  const activeItem =
    filteredItems.find((i) => `${i.facilityId}::${i.medicineId}` === selectedPairKey) ??
    filteredItems[0] ??
    null;

  const activeExpiry = activeItem
    ? (snapshot.expirySummaries.find(
        (e) => e.facilityId === activeItem.facilityId && e.medicineId === activeItem.medicineId,
      ) ?? null)
    : null;

  function handleSort(key: SortKey) {
    if (sortKey === key) {
      setSortAsc(!sortAsc);
      return;
    }
    setSortKey(key);
    setSortAsc(true);
  }

  return (
    <div className="space-y-6">
      <section
        aria-labelledby="inventory-table-heading"
        className="rounded-xl border border-[#1e3156] bg-[#0d172c] p-5"
      >
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 id="inventory-table-heading" className="text-base font-semibold text-white">
              Medicine Inventory & Depletion Risk Matrix
            </h2>
            <p className="text-xs text-slate-400">
              Select any facility-medicine line to inspect its simulated depletion trajectory and
              FEFO batches
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <label className="relative">
              <span className="sr-only">Search medicines</span>
              <Search
                className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-400"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search medicine, ID, category..."
                className="w-56 rounded-lg border border-[#243b67] bg-[#081022] py-1.5 pl-8 pr-3 text-xs text-slate-100 placeholder:text-slate-500"
              />
            </label>

            <select
              aria-label="Filter by stockout risk status"
              value={riskFilter}
              onChange={(e) => setRiskFilter(e.target.value as RiskLevel | "all")}
              className="rounded-lg border border-[#243b67] bg-[#081022] px-2.5 py-1.5 text-xs text-slate-100"
            >
              <option value="all">All Risk Statuses</option>
              <option value="critical">Critical (≤3d)</option>
              <option value="high">High (≤7d)</option>
              <option value="moderate">Moderate (≤14d)</option>
              <option value="healthy">Healthy (&gt;14d)</option>
            </select>
          </div>
        </div>

        <div className="mt-4 overflow-x-auto rounded-lg border border-[#1a2b4c]">
          <table className="w-full border-collapse text-left text-xs">
            <thead className="bg-[#081022] text-[11px] uppercase tracking-wider text-slate-400">
              <tr>
                <th scope="col" className="px-3 py-2.5">
                  <button
                    type="button"
                    onClick={() => handleSort("medicineName")}
                    className="inline-flex items-center gap-1 font-semibold hover:text-white"
                  >
                    Medicine
                    <ArrowUpDown className="h-3 w-3" aria-hidden="true" />
                  </button>
                </th>
                <th scope="col" className="px-3 py-2.5">
                  ID
                </th>
                <th scope="col" className="px-3 py-2.5">
                  Category
                </th>
                <th scope="col" className="px-3 py-2.5">
                  Facility
                </th>
                <th scope="col" className="px-3 py-2.5 text-right">
                  <button
                    type="button"
                    onClick={() => handleSort("netAvailableStock")}
                    className="inline-flex items-center gap-1 font-semibold hover:text-white"
                  >
                    Available
                    <ArrowUpDown className="h-3 w-3" aria-hidden="true" />
                  </button>
                </th>
                <th scope="col" className="px-3 py-2.5 text-right">
                  Reserved
                </th>
                <th scope="col" className="px-3 py-2.5 text-right">
                  Daily Use
                </th>
                <th scope="col" className="px-3 py-2.5 text-right">
                  <button
                    type="button"
                    onClick={() => handleSort("daysRemaining")}
                    className="inline-flex items-center gap-1 font-semibold hover:text-white"
                  >
                    Days Left
                    <ArrowUpDown className="h-3 w-3" aria-hidden="true" />
                  </button>
                </th>
                <th scope="col" className="px-3 py-2.5">
                  Earliest Expiry
                </th>
                <th scope="col" className="px-3 py-2.5 text-right">
                  Reorder Lvl
                </th>
                <th scope="col" className="px-3 py-2.5">
                  Status
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1a2b4c]">
              {filteredItems.length === 0 ? (
                <tr>
                  <td colSpan={11} className="px-4 py-6 text-center text-slate-400">
                    No inventory records match the current search or filter criteria.
                  </td>
                </tr>
              ) : (
                filteredItems.map((item) => {
                  const key = `${item.facilityId}::${item.medicineId}`;
                  const isSelected =
                    activeItem?.facilityId === item.facilityId &&
                    activeItem?.medicineId === item.medicineId;
                  return (
                    <tr
                      key={key}
                      onClick={() => setSelectedPairKey(key)}
                      className={`cursor-pointer transition ${
                        isSelected ? "bg-sky-500/15" : "bg-[#0d172c] hover:bg-[#12203b]"
                      }`}
                    >
                      <td className="px-3 py-2.5 font-semibold text-white">
                        <button
                          type="button"
                          onClick={() => setSelectedPairKey(key)}
                          className="text-left hover:text-sky-300"
                        >
                          {item.medicineName}
                        </button>
                      </td>
                      <td className="px-3 py-2.5 font-mono text-slate-400">{item.medicineId}</td>
                      <td className="px-3 py-2.5 text-slate-300">{item.category}</td>
                      <td className="px-3 py-2.5 text-slate-300">{item.facilityName}</td>
                      <td className="px-3 py-2.5 text-right font-mono text-slate-100 tabular-nums">
                        {item.netAvailableStock.toLocaleString()} {item.unit}
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono text-slate-400 tabular-nums">
                        {item.reservedStock.toLocaleString()}
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono text-slate-300 tabular-nums">
                        {item.averageDailyConsumption}/d
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono font-semibold text-white tabular-nums">
                        {item.daysRemaining ?? "∞"}d
                      </td>
                      <td className="px-3 py-2.5 font-mono text-slate-300">
                        {item.earliestExpiryDate ?? "N/A"}
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono text-slate-400 tabular-nums">
                        {item.reorderLevel.toLocaleString()}
                      </td>
                      <td className="px-3 py-2.5">
                        <RiskBadge level={item.riskLevel} />
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      {activeItem && (
        <div className="grid gap-6 lg:grid-cols-12">
          <DepletionForecastChart
            item={activeItem}
            horizon={horizon}
            onHorizonChange={setHorizon}
          />
          <BatchExpiryPanel expirySummary={activeExpiry} />
        </div>
      )}
    </div>
  );
}

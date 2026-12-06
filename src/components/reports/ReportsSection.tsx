"use client";

import { Download, FileText } from "lucide-react";
import { RiskBadge } from "@/components/shared/RiskBadge";
import { downloadCsvFile } from "@/lib/utils/csv";
import type { SupplyIntelligenceSnapshot } from "@/types/supply";

interface ReportsSectionProps {
  snapshot: SupplyIntelligenceSnapshot;
  selectedFacilityId: string;
}

interface CsvReportSpec {
  id: string;
  buttonLabel: string;
  buttonClasses: string;
  filename: string;
  headers: string[];
  rows: () => (string | number | null)[][];
}

/**
 * Displays operational supply-chain summaries and provides one-click RFC-4180
 * CSV downloads across stockout, expiry, redistribution, procurement, and facility data.
 */
export function ReportsSection({ snapshot, selectedFacilityId }: ReportsSectionProps) {
  const assessments = snapshot.stockoutAssessments.filter(
    (a) => selectedFacilityId === "all" || a.facilityId === selectedFacilityId,
  );
  const expiryItems = snapshot.expirySummaries.filter(
    (e) =>
      (selectedFacilityId === "all" || e.facilityId === selectedFacilityId) &&
      (e.expiringWithin30DaysQuantity > 0 ||
        e.estimatedWastageQuantity > 0 ||
        e.expiredQuantity > 0),
  );
  const proposals = snapshot.redistributionProposals.filter(
    (p) =>
      selectedFacilityId === "all" ||
      p.sourceFacilityId === selectedFacilityId ||
      p.destinationFacilityId === selectedFacilityId,
  );
  const procurements = snapshot.procurementRecommendations.filter(
    (o) => selectedFacilityId === "all" || o.facilityId === selectedFacilityId,
  );

  const csvReports: CsvReportSpec[] = [
    {
      id: "stockout",
      buttonLabel: "Stockout CSV",
      buttonClasses: "border-sky-500/40 bg-sky-500/15 text-sky-200 hover:bg-sky-500/25",
      filename: `medsupply-stockout-risk-${snapshot.scenario.id}.csv`,
      headers: [
        "Medicine ID",
        "Medicine",
        "Facility",
        "Net Stock",
        "Reserved",
        "Daily Consumption",
        "Days Remaining",
        "Predicted Runout",
        "Risk Level",
      ],
      rows: () =>
        assessments.map((a) => [
          a.medicineId,
          a.medicineName,
          a.facilityName,
          a.netAvailableStock,
          a.reservedStock,
          a.averageDailyConsumption,
          a.daysRemaining,
          a.predictedStockoutDate,
          a.riskLevel,
        ]),
    },
    {
      id: "expiry",
      buttonLabel: "Expiry CSV",
      buttonClasses: "border-amber-500/40 bg-amber-500/15 text-amber-200 hover:bg-amber-500/25",
      filename: `medsupply-expiry-risk-${snapshot.scenario.id}.csv`,
      headers: [
        "Medicine",
        "Facility",
        "Total Qty",
        "Expired Qty",
        "Expiring <=30d Qty",
        "Estimated Wastage",
        "Earliest Usable Expiry",
      ],
      rows: () =>
        expiryItems.map((e) => [
          e.medicineName,
          e.facilityName,
          e.totalQuantity,
          e.expiredQuantity,
          e.expiringWithin30DaysQuantity,
          e.estimatedWastageQuantity,
          e.earliestUsableExpiryDate,
        ]),
    },
    {
      id: "redistribution",
      buttonLabel: "Redistribution CSV",
      buttonClasses:
        "border-emerald-500/40 bg-emerald-500/15 text-emerald-200 hover:bg-emerald-500/25",
      filename: `medsupply-redistribution-${snapshot.scenario.id}.csv`,
      headers: [
        "Proposal ID",
        "Medicine",
        "Source Facility",
        "Destination Facility",
        "Quantity",
        "Transit Days",
        "Est. Arrival",
        "Recipient Days Before",
        "Recipient Days After",
        "Wastage Prevented",
      ],
      rows: () =>
        proposals.map((p) => [
          p.id,
          p.medicineName,
          p.sourceFacilityName,
          p.destinationFacilityName,
          p.recommendedQuantity,
          p.transitLeadTimeDays,
          p.estimatedArrivalDate,
          p.recipientDaysBefore,
          p.recipientDaysAfter,
          p.wastagePreventedUnits,
        ]),
    },
    {
      id: "procurement",
      buttonLabel: "Procurement CSV",
      buttonClasses:
        "border-purple-500/40 bg-purple-500/15 text-purple-200 hover:bg-purple-500/25",
      filename: `medsupply-procurement-${snapshot.scenario.id}.csv`,
      headers: [
        "Order ID",
        "Medicine",
        "Facility",
        "Net Stock",
        "Confirmed Incoming",
        "Suggested Qty",
        "Lead Time (d)",
        "Order Date",
        "Priority",
        "Est. Cost USD",
      ],
      rows: () =>
        procurements.map((o) => [
          o.id,
          o.medicineName,
          o.facilityName,
          o.netAvailableStock,
          o.confirmedIncomingStock,
          o.suggestedOrderQuantity,
          o.effectiveLeadTimeDays,
          o.recommendedOrderDate,
          o.priority,
          o.estimatedCostUsd,
        ]),
    },
    {
      id: "facility",
      buttonLabel: "Facility Summary CSV",
      buttonClasses: "border-slate-500/50 bg-slate-800 text-slate-200 hover:border-sky-400/50",
      filename: `medsupply-facility-summary-${snapshot.scenario.id}.csv`,
      headers: [
        "Facility ID",
        "Facility Name",
        "Usable Units",
        "Capacity Units",
        "Utilization %",
        "Critical",
        "High",
        "Moderate",
        "Healthy",
        "Potential Wastage Units",
      ],
      rows: () =>
        snapshot.facilityOverviews.map((f) => [
          f.facility.id,
          f.facility.name,
          f.totalUsableUnits,
          f.totalCapacityUnits,
          f.utilizationPct,
          f.criticalCount,
          f.highRiskCount,
          f.moderateRiskCount,
          f.healthyCount,
          f.potentialWastageUnits,
        ]),
    },
  ];

  return (
    <div className="space-y-6">
      <section
        aria-labelledby="reports-heading"
        className="rounded-xl border border-[#1e3156] bg-[#0d172c] p-5"
      >
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 id="reports-heading" className="text-base font-semibold text-white">
              Operational Supply Reports & CSV Exports
            </h2>
            <p className="text-xs text-slate-400">
              Scenario: <strong className="text-slate-200">{snapshot.scenario.name}</strong> · All
              reports contain simulated demonstration records only.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {csvReports.map((spec) => (
              <button
                key={spec.id}
                type="button"
                onClick={() => downloadCsvFile(spec.filename, spec.headers, spec.rows())}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition ${spec.buttonClasses}`}
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                {spec.buttonLabel}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-5 grid gap-4 md:grid-cols-2">
          <div className="rounded-lg border border-[#1a2b4c] bg-[#081022] p-4">
            <div className="flex items-center gap-2 text-xs font-semibold text-white">
              <FileText className="h-4 w-4 text-red-300" aria-hidden="true" />
              <h3>1. Stockout Risk Report</h3>
            </div>
            <div className="mt-3 space-y-2 text-xs">
              {assessments
                .filter((a) => a.riskLevel !== "healthy")
                .slice(0, 5)
                .map((a) => (
                  <div
                    key={`${a.facilityId}-${a.medicineId}`}
                    className="flex items-center justify-between gap-2 border-b border-[#1a2b4c] pb-1.5 last:border-0"
                  >
                    <span className="text-slate-200">
                      {a.medicineName} ({a.facilityName})
                    </span>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-slate-300 tabular-nums">
                        {a.daysRemaining ?? "∞"}d
                      </span>
                      <RiskBadge level={a.riskLevel} />
                    </div>
                  </div>
                ))}
            </div>
          </div>

          <div className="rounded-lg border border-[#1a2b4c] bg-[#081022] p-4">
            <div className="flex items-center gap-2 text-xs font-semibold text-white">
              <FileText className="h-4 w-4 text-amber-300" aria-hidden="true" />
              <h3>2. Expiry & Wastage Risk Report</h3>
            </div>
            <div className="mt-3 space-y-2 text-xs">
              {expiryItems.slice(0, 5).map((e) => (
                <div
                  key={`${e.facilityId}-${e.medicineId}`}
                  className="flex items-center justify-between gap-2 border-b border-[#1a2b4c] pb-1.5 last:border-0"
                >
                  <span className="text-slate-200">
                    {e.medicineName} ({e.facilityName})
                  </span>
                  <span className="font-mono text-amber-200 tabular-nums">
                    {e.estimatedWastageQuantity} {e.unit} risk
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-lg border border-[#1a2b4c] bg-[#081022] p-4">
            <div className="flex items-center gap-2 text-xs font-semibold text-white">
              <FileText className="h-4 w-4 text-emerald-300" aria-hidden="true" />
              <h3>3. Redistribution Opportunities ({proposals.length})</h3>
            </div>
            <div className="mt-3 space-y-2 text-xs">
              {proposals.slice(0, 5).map((p) => (
                <div
                  key={p.id}
                  className="flex items-center justify-between gap-2 border-b border-[#1a2b4c] pb-1.5 last:border-0"
                >
                  <span className="text-slate-200">
                    {p.medicineName}: {p.sourceFacilityName} → {p.destinationFacilityName}
                  </span>
                  <span className="font-mono text-emerald-300 tabular-nums">
                    {p.recommendedQuantity} {p.unit}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-lg border border-[#1a2b4c] bg-[#081022] p-4">
            <div className="flex items-center gap-2 text-xs font-semibold text-white">
              <FileText className="h-4 w-4 text-sky-300" aria-hidden="true" />
              <h3>4. Facility-Level Inventory Summary</h3>
            </div>
            <div className="mt-3 space-y-2 text-xs">
              {snapshot.facilityOverviews.map((f) => (
                <div
                  key={f.facility.id}
                  className="flex items-center justify-between gap-2 border-b border-[#1a2b4c] pb-1.5 last:border-0"
                >
                  <span className="text-slate-200">{f.facility.name}</span>
                  <span className="font-mono text-slate-300 tabular-nums">
                    {f.totalUsableUnits.toLocaleString()} units ({f.utilizationPct}% cap)
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}

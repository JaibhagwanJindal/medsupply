import { NextRequest, NextResponse } from "next/server";
import { computeSupplySnapshot } from "@/lib/services/supplyEngine";
import { SimulationQuerySchema } from "@/lib/validation/schemas";
import type { SupplyIntelligenceSnapshot } from "@/types/supply";

function splitCsvIds(value: string | undefined): string[] {
  if (!value) return [];
  return value
    .split(",")
    .map((s) => s.trim())
    .filter((s) => s.length > 0 && s.length <= 80);
}

export interface ParsedQueryContext {
  snapshot: SupplyIntelligenceSnapshot;
  facilityId?: string;
  medicineId?: string;
}

export function resolveSnapshotFromRequest(
  request: NextRequest,
): { ok: true; data: ParsedQueryContext } | { ok: false; response: NextResponse } {
  const searchParams = Object.fromEntries(request.nextUrl.searchParams.entries());
  const parsed = SimulationQuerySchema.safeParse(searchParams);

  if (!parsed.success) {
    return {
      ok: false,
      response: NextResponse.json(
        {
          error: "Invalid query parameters.",
          details: parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`),
        },
        { status: 400 },
      ),
    };
  }

  const {
    scenario,
    facilityId,
    medicineId,
    demandMultiplier,
    leadTimeExtraDays,
    approvedTransferIds,
    rejectedTransferIds,
  } = parsed.data;

  const snapshot = computeSupplySnapshot({
    scenarioId: scenario,
    overrides: {
      demandMultiplier,
      supplierLeadTimeExtraDays: leadTimeExtraDays,
      approvedTransferIds: splitCsvIds(approvedTransferIds),
      rejectedTransferIds: splitCsvIds(rejectedTransferIds),
    },
  });

  return {
    ok: true,
    data: { snapshot, facilityId, medicineId },
  };
}

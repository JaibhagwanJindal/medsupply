import { NextRequest, NextResponse } from "next/server";
import { resolveSnapshotFromRequest } from "@/lib/services/apiHelpers";

export async function GET(request: NextRequest): Promise<NextResponse> {
  const resolved = resolveSnapshotFromRequest(request);
  if (!resolved.ok) {
    return resolved.response;
  }

  const { snapshot, facilityId } = resolved.data;
  const assessments = facilityId
    ? snapshot.stockoutAssessments.filter((a) => a.facilityId === facilityId)
    : snapshot.stockoutAssessments;

  return NextResponse.json({
    referenceDate: snapshot.referenceDate,
    isSimulatedData: snapshot.isSimulatedData,
    scenario: snapshot.scenario,
    effectiveDemandMultiplier: snapshot.effectiveDemandMultiplier,
    kpis: snapshot.kpis,
    facilities: snapshot.facilities,
    facilityOverviews: snapshot.facilityOverviews,
    stockoutAssessments: assessments,
    redistributionProposals: snapshot.redistributionProposals.slice(0, 5),
    procurementRecommendations: snapshot.procurementRecommendations.slice(0, 5),
    deterministicSummary: snapshot.deterministicSummary,
  });
}

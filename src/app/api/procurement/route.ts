import { NextRequest, NextResponse } from "next/server";
import { resolveSnapshotFromRequest } from "@/lib/services/apiHelpers";

export async function GET(request: NextRequest): Promise<NextResponse> {
  const resolved = resolveSnapshotFromRequest(request);
  if (!resolved.ok) {
    return resolved.response;
  }

  const { snapshot, facilityId, medicineId } = resolved.data;
  const recommendations = snapshot.procurementRecommendations.filter(
    (o) =>
      (!facilityId || o.facilityId === facilityId) &&
      (!medicineId || o.medicineId === medicineId),
  );

  return NextResponse.json({
    referenceDate: snapshot.referenceDate,
    isSimulatedData: snapshot.isSimulatedData,
    scenario: snapshot.scenario,
    count: recommendations.length,
    recommendations,
  });
}

import { NextRequest, NextResponse } from "next/server";
import { resolveSnapshotFromRequest } from "@/lib/services/apiHelpers";

export async function GET(request: NextRequest): Promise<NextResponse> {
  const resolved = resolveSnapshotFromRequest(request);
  if (!resolved.ok) {
    return resolved.response;
  }

  const { snapshot, facilityId, medicineId } = resolved.data;
  const items = snapshot.stockoutAssessments.filter(
    (a) =>
      (!facilityId || a.facilityId === facilityId) &&
      (!medicineId || a.medicineId === medicineId),
  );
  const expirySummaries = snapshot.expirySummaries.filter(
    (e) =>
      (!facilityId || e.facilityId === facilityId) &&
      (!medicineId || e.medicineId === medicineId),
  );

  return NextResponse.json({
    referenceDate: snapshot.referenceDate,
    isSimulatedData: snapshot.isSimulatedData,
    scenario: snapshot.scenario,
    count: items.length,
    items,
    expirySummaries,
  });
}

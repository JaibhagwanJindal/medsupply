import { NextRequest, NextResponse } from "next/server";
import { resolveSnapshotFromRequest } from "@/lib/services/apiHelpers";

export async function GET(request: NextRequest): Promise<NextResponse> {
  const resolved = resolveSnapshotFromRequest(request);
  if (!resolved.ok) {
    return resolved.response;
  }

  const { snapshot, facilityId, medicineId } = resolved.data;
  const proposals = snapshot.redistributionProposals.filter(
    (p) =>
      (!medicineId || p.medicineId === medicineId) &&
      (!facilityId ||
        p.sourceFacilityId === facilityId ||
        p.destinationFacilityId === facilityId),
  );

  return NextResponse.json({
    referenceDate: snapshot.referenceDate,
    isSimulatedData: snapshot.isSimulatedData,
    scenario: snapshot.scenario,
    count: proposals.length,
    proposals,
  });
}

import { NextRequest, NextResponse } from "next/server";
import { resolveSnapshotFromRequest } from "@/lib/services/apiHelpers";

export async function GET(request: NextRequest): Promise<NextResponse> {
  const resolved = resolveSnapshotFromRequest(request);
  if (!resolved.ok) {
    return resolved.response;
  }

  const { snapshot, facilityId, medicineId } = resolved.data;
  const forecasts = snapshot.stockoutAssessments
    .filter(
      (a) =>
        (!facilityId || a.facilityId === facilityId) &&
        (!medicineId || a.medicineId === medicineId),
    )
    .map((a) => ({
      facilityId: a.facilityId,
      facilityName: a.facilityName,
      medicineId: a.medicineId,
      medicineName: a.medicineName,
      unit: a.unit,
      netAvailableStock: a.netAvailableStock,
      averageDailyConsumption: a.averageDailyConsumption,
      daysRemaining: a.daysRemaining,
      predictedStockoutDate: a.predictedStockoutDate,
      riskLevel: a.riskLevel,
      forecast7d: a.forecast7d,
      forecast14d: a.forecast14d,
      forecast30d: a.forecast30d,
    }));

  return NextResponse.json({
    referenceDate: snapshot.referenceDate,
    isSimulatedData: snapshot.isSimulatedData,
    scenario: snapshot.scenario,
    count: forecasts.length,
    forecasts,
  });
}

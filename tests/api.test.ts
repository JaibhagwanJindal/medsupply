import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it } from "vitest";
import { POST as postAiAnalyze } from "@/app/api/ai/analyze/route";
import { GET as getDashboard } from "@/app/api/dashboard/route";
import { GET as getForecast } from "@/app/api/forecast/route";
import { GET as getInventory } from "@/app/api/inventory/route";
import { GET as getProcurement } from "@/app/api/procurement/route";
import { GET as getRedistribution } from "@/app/api/redistribution/route";
import { checkRateLimit, resetRateLimitStore } from "@/lib/services/rateLimit";

beforeEach(() => {
  resetRateLimitStore();
  delete process.env.GEMINI_API_KEY;
});

describe("Supply Intelligence GET API Routes", () => {
  it("returns dashboard KPIs and supports facility + transfer CSV query filters", async () => {
    const req = new NextRequest(
      "http://localhost:3000/api/dashboard?scenario=normal&facilityId=fac-chc-north&approvedTransferIds=TRF-MED-001-CGH-CHCN&rejectedTransferIds=TRF-MED-003-DMCS-CHCN",
    );
    const res = await getDashboard(req);
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(body.isSimulatedData).toBe(true);
    expect(body.kpis.totalMedicinesTracked).toBe(8);
    expect(body.stockoutAssessments).toHaveLength(8);
    expect(body.expirySummaries).toHaveLength(8);
  });

  it("filters inventory, forecast, redistribution, and procurement routes cleanly", async () => {
    const invReq = new NextRequest(
      "http://localhost:3000/api/inventory?facilityId=fac-chc-north&medicineId=MED-001",
    );
    const invRes = await getInventory(invReq);
    const invBody = await invRes.json();
    expect(invRes.status).toBe(200);
    expect(invBody.count).toBe(1);

    const fcReq = new NextRequest(
      "http://localhost:3000/api/forecast?facilityId=fac-chc-north&medicineId=MED-001",
    );
    const fcRes = await getForecast(fcReq);
    const fcBody = await fcRes.json();
    expect(fcRes.status).toBe(200);
    expect(fcBody.forecasts).toHaveLength(1);
    expect(fcBody.forecasts[0].forecast30d).toHaveLength(31);

    const redReq = new NextRequest(
      "http://localhost:3000/api/redistribution?scenario=demand-surge&facilityId=fac-city-general&medicineId=MED-001",
    );
    const redRes = await getRedistribution(redReq);
    const redBody = await redRes.json();
    expect(redRes.status).toBe(200);
    expect(Array.isArray(redBody.proposals)).toBe(true);

    const procReq = new NextRequest(
      "http://localhost:3000/api/procurement?scenario=supplier-delay&facilityId=fac-city-general&medicineId=MED-006",
    );
    const procRes = await getProcurement(procReq);
    const procBody = await procRes.json();
    expect(procRes.status).toBe(200);
    expect(procBody.count).toBeGreaterThan(0);
  });

  it("rejects invalid query parameters with 400 across all GET routes", async () => {
    const badUrl = "?scenario=invalid-scenario";
    expect((await getDashboard(new NextRequest(`http://localhost:3000/api/dashboard${badUrl}`))).status).toBe(400);
    expect((await getInventory(new NextRequest(`http://localhost:3000/api/inventory${badUrl}`))).status).toBe(400);
    expect((await getForecast(new NextRequest(`http://localhost:3000/api/forecast${badUrl}`))).status).toBe(400);
    expect((await getRedistribution(new NextRequest(`http://localhost:3000/api/redistribution${badUrl}`))).status).toBe(400);
    expect((await getProcurement(new NextRequest(`http://localhost:3000/api/procurement${badUrl}`))).status).toBe(400);
  });
});

describe("POST /api/ai/analyze & Rate Limiter", () => {
  it("returns deterministic fallback when API key is unset", async () => {
    const req = new NextRequest("http://localhost:3000/api/ai/analyze", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-forwarded-for": "10.0.0.1" },
      body: JSON.stringify({ scenarioId: "normal", focus: "executive-summary" }),
    });
    const res = await postAiAnalyze(req);
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(body.source).toBe("deterministic-fallback");
    expect(body.analysis.summary).toBeTruthy();
  });

  it("rejects malformed JSON and invalid schemas with 400", async () => {
    const badJson = new NextRequest("http://localhost:3000/api/ai/analyze", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-forwarded-for": "10.0.0.2" },
      body: "{bad json",
    });
    expect((await postAiAnalyze(badJson)).status).toBe(400);

    const badSchema = new NextRequest("http://localhost:3000/api/ai/analyze", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-forwarded-for": "10.0.0.2" },
      body: JSON.stringify({ focus: "unknown-focus" }),
    });
    expect((await postAiAnalyze(badSchema)).status).toBe(400);
  });

  it("rejects oversized payloads by header or body length with 413", async () => {
    const largeText = "x".repeat(17 * 1024);
    const reqByBody = new NextRequest("http://localhost:3000/api/ai/analyze", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-forwarded-for": "10.0.0.3" },
      body: JSON.stringify({ scenarioId: "normal", medicineId: largeText }),
    });
    expect((await postAiAnalyze(reqByBody)).status).toBe(413);

    const reqByHeader = new NextRequest("http://localhost:3000/api/ai/analyze", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "content-length": String(20 * 1024),
        "x-real-ip": "10.0.0.4",
      },
      body: "{}",
    });
    expect((await postAiAnalyze(reqByHeader)).status).toBe(413);
  });

  it("enforces rate limiting with 429 and evicts stale entries above store cap", async () => {
    const headers = { "Content-Type": "application/json", "x-forwarded-for": "10.0.0.99" };
    for (let i = 0; i < 20; i++) {
      const okReq = new NextRequest("http://localhost:3000/api/ai/analyze", {
        method: "POST",
        headers,
        body: JSON.stringify({ scenarioId: "normal", focus: "executive-summary" }),
      });
      expect((await postAiAnalyze(okReq)).status).toBe(200);
    }

    const limitedReq = new NextRequest("http://localhost:3000/api/ai/analyze", {
      method: "POST",
      headers,
      body: JSON.stringify({ scenarioId: "normal", focus: "executive-summary" }),
    });
    expect((await postAiAnalyze(limitedReq)).status).toBe(429);

    for (let k = 0; k < 505; k++) {
      const r = checkRateLimit(`bulk-client-${k}`, 5, 60_000, 100_000);
      expect(r.allowed).toBe(true);
    }
  });
});

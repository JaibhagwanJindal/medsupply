import { afterEach, describe, expect, it } from "vitest";
import {
  analyzeSupplyWithGemini,
  type GeminiClientAdapter,
} from "@/lib/services/gemini";
import { computeSupplySnapshot } from "@/lib/services/supplyEngine";

const originalEnv = { ...process.env };

afterEach(() => {
  process.env = { ...originalEnv };
});

describe("Gemini AI Service", () => {
  const snapshot = computeSupplySnapshot({ scenarioId: "normal" });

  it("falls back deterministically across all 5 analysis focus modes when API key is missing", async () => {
    delete process.env.GEMINI_API_KEY;

    const focuses = [
      "executive-summary",
      "stockout-risk",
      "redistribution",
      "expiry-risk",
      "procurement",
    ] as const;

    for (const focus of focuses) {
      const result = await analyzeSupplyWithGemini({
        snapshot,
        request: {
          scenarioId: "normal",
          focus,
          facilityId: focus === "expiry-risk" ? "fac-dmc-south" : undefined,
        },
      });

      expect(result.source).toBe("deterministic-fallback");
      expect(result.aiAvailable).toBe(false);
      expect(result.fallbackReason).toContain("GEMINI_API_KEY");
      expect(result.analysis.summary.length).toBeGreaterThan(10);
      expect(result.analysis.keyDrivers.length).toBeGreaterThan(0);
      expect(result.analysis.recommendedActions.length).toBeGreaterThan(0);
    }
  });

  it("returns validated Gemini JSON when API key and valid adapter response succeed", async () => {
    process.env.GEMINI_API_KEY = "test-key-placeholder";
    process.env.GEMINI_MODEL = "gemini-3-flash-preview";

    const mockAdapter: GeminiClientAdapter = {
      async generateJson() {
        return JSON.stringify({
          summary:
            "City General Hospital can transfer 1400 tablets of Paracetamol 500mg to Community Health Centre North.",
          keyDrivers: [
            "CHCN has 2.2 days remaining on Paracetamol 500mg.",
            "CGH holds surplus above its 1800-tablet safety stock.",
          ],
          recommendedActions: ["Approve simulated transfer TRF-MED-001-CGH-CHCN."],
          riskNote: "Simulated demonstration dataset; verify physical batch before dispatch.",
        });
      },
    };

    const result = await analyzeSupplyWithGemini({
      snapshot,
      request: {
        scenarioId: "normal",
        focus: "redistribution",
        proposalId: snapshot.redistributionProposals[0]?.id,
      },
      adapter: mockAdapter,
    });

    expect(result.source).toBe("gemini");
    expect(result.aiAvailable).toBe(true);
    expect(result.model).toBe("gemini-3-flash-preview");
    expect(result.analysis.keyDrivers).toHaveLength(2);
  });

  it("handles markdown-fenced JSON from Gemini cleanly", async () => {
    process.env.GEMINI_API_KEY = "test-key-placeholder";

    const mockAdapter: GeminiClientAdapter = {
      async generateJson() {
        return [
          "```json",
          JSON.stringify({
            summary: "Procurement analysis completed using verified lead times.",
            keyDrivers: ["Cefixime 200mg is tight across all 3 facilities."],
            recommendedActions: ["Initiate simulated PO for Cefixime 200mg."],
            riskNote: "Simulated data only.",
          }),
          "```",
        ].join("\n");
      },
    };

    const result = await analyzeSupplyWithGemini({
      snapshot,
      request: { scenarioId: "normal", focus: "procurement", medicineId: "MED-006" },
      adapter: mockAdapter,
    });

    expect(result.source).toBe("gemini");
    expect(result.aiAvailable).toBe(true);
  });

  it("falls back safely when Gemini returns malformed or schema-invalid output", async () => {
    process.env.GEMINI_API_KEY = "test-key-placeholder";

    const invalidJsonAdapter: GeminiClientAdapter = {
      async generateJson() {
        return "{ not valid json";
      },
    };
    const res1 = await analyzeSupplyWithGemini({
      snapshot,
      request: { scenarioId: "normal", focus: "expiry-risk" },
      adapter: invalidJsonAdapter,
    });
    expect(res1.source).toBe("deterministic-fallback");
    expect(res1.aiAvailable).toBe(false);

    const badSchemaAdapter: GeminiClientAdapter = {
      async generateJson() {
        return JSON.stringify({ summary: "short" });
      },
    };
    const res2 = await analyzeSupplyWithGemini({
      snapshot,
      request: { scenarioId: "normal", focus: "stockout-risk" },
      adapter: badSchemaAdapter,
    });
    expect(res2.source).toBe("deterministic-fallback");
    expect(res2.fallbackReason).toContain("malformed");
  });

  it("falls back safely when Gemini times out or throws generic service errors", async () => {
    process.env.GEMINI_API_KEY = "test-key-placeholder";

    const timeoutAdapter: GeminiClientAdapter = {
      async generateJson() {
        throw new Error("Gemini request timed out.");
      },
    };
    const timeoutRes = await analyzeSupplyWithGemini({
      snapshot,
      request: { scenarioId: "normal", focus: "executive-summary" },
      adapter: timeoutAdapter,
    });
    expect(timeoutRes.source).toBe("deterministic-fallback");
    expect(timeoutRes.fallbackReason).toContain("timed out");

    const errorAdapter: GeminiClientAdapter = {
      async generateJson() {
        throw new Error("Upstream 503");
      },
    };
    const errRes = await analyzeSupplyWithGemini({
      snapshot,
      request: { scenarioId: "normal", focus: "executive-summary" },
      adapter: errorAdapter,
    });
    expect(errRes.source).toBe("deterministic-fallback");
    expect(errRes.fallbackReason).toContain("unavailable");
  });
});

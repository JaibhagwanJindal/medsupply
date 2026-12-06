import { GoogleGenAI } from "@google/genai";
import {
  AiAnalyzeRequest,
  AiStructuredResponse,
  AiStructuredResponseSchema,
} from "@/lib/validation/schemas";
import type {
  ExpirySummaryItem,
  ProcurementRecommendation,
  RedistributionProposal,
  StockoutAssessment,
  SupplyIntelligenceSnapshot,
} from "@/types/supply";

const DEFAULT_GEMINI_MODEL = "gemini-3-flash-preview";
const DEFAULT_TIMEOUT_MS = 20_000;

const SYSTEM_INSTRUCTION = [
  "You are the Project MedSupply AI Supply-Chain Intelligence Analyst.",
  "Your role is to explain deterministic medicine supply calculations clearly for healthcare supply-chain coordinators.",
  "CRITICAL RULES:",
  "1. NEVER invent, alter, or extrapolate stock quantities, consumption rates, expiry dates, or facility counts.",
  "2. ONLY cite numbers, facility names, medicine names, batch IDs, and recommendations present in the supplied JSON context.",
  "3. All data is simulated demonstration data. Never claim real hospital operations or give clinical medical advice.",
  "4. Return strictly valid JSON with keys: summary (<=1000 chars), keyDrivers (2-5 concise strings), recommendedActions (2-5 concise strings), riskNote (<=400 chars).",
].join("\n");

export interface GeminiClientAdapter {
  generateJson(params: {
    apiKey: string;
    model: string;
    systemInstruction: string;
    prompt: string;
    timeoutMs: number;
  }): Promise<string>;
}

const defaultAdapter: GeminiClientAdapter = {
  async generateJson({ apiKey, model, systemInstruction, prompt, timeoutMs }) {
    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: { apiVersion: "v1beta" },
    });
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const responsePromise = ai.models.generateContent({
        model,
        contents: prompt,
        config: {
          systemInstruction,
          responseMimeType: "application/json",
          temperature: 0.2,
          maxOutputTokens: 2048,
          abortSignal: controller.signal,
        },
      });

      const timeoutPromise = new Promise<never>((_, reject) => {
        controller.signal.addEventListener("abort", () => {
          reject(new Error("Gemini request timed out."));
        });
      });

      const response = await Promise.race([responsePromise, timeoutPromise]);
      const text = response.text;
      if (!text || typeof text !== "string") {
        throw new Error("Empty response returned by Gemini.");
      }
      return text;
    } finally {
      clearTimeout(timer);
    }
  },
};

export interface AiAnalysisResult {
  source: "gemini" | "deterministic-fallback";
  aiAvailable: boolean;
  model: string | null;
  fallbackReason?: string;
  generatedAt: string;
  focus: AiAnalyzeRequest["focus"];
  analysis: AiStructuredResponse;
}

interface FilteredSnapshotItems {
  assessments: StockoutAssessment[];
  proposals: RedistributionProposal[];
  procurements: ProcurementRecommendation[];
  expiry: ExpirySummaryItem[];
}

/**
 * Shared filter helper ensuring grounded AI prompts and fallback explanations
 * inspect the exact same scoped subset of deterministic records.
 */
function filterSnapshotForRequest(
  snapshot: SupplyIntelligenceSnapshot,
  request: AiAnalyzeRequest,
): FilteredSnapshotItems {
  const { facilityId, medicineId, proposalId } = request;

  const assessments = [...snapshot.stockoutAssessments]
    .filter(
      (a) =>
        (!facilityId || a.facilityId === facilityId) &&
        (!medicineId || a.medicineId === medicineId),
    )
    .sort((a, b) => (a.daysRemaining ?? 999) - (b.daysRemaining ?? 999));

  const proposals = snapshot.redistributionProposals.filter(
    (p) =>
      (!proposalId || p.id === proposalId) &&
      (!medicineId || p.medicineId === medicineId) &&
      (!facilityId ||
        p.sourceFacilityId === facilityId ||
        p.destinationFacilityId === facilityId),
  );

  const procurements = snapshot.procurementRecommendations.filter(
    (o) =>
      (!facilityId || o.facilityId === facilityId) &&
      (!medicineId || o.medicineId === medicineId),
  );

  const expiry = [...snapshot.expirySummaries]
    .filter(
      (e) =>
        (!facilityId || e.facilityId === facilityId) &&
        (!medicineId || e.medicineId === medicineId) &&
        (e.estimatedWastageQuantity > 0 ||
          e.expiringWithin30DaysQuantity > 0 ||
          e.expiredQuantity > 0),
    )
    .sort((a, b) => b.estimatedWastageQuantity - a.estimatedWastageQuantity);

  return { assessments, proposals, procurements, expiry };
}

/**
 * Extracts grounded deterministic facts for the requested analysis focus.
 */
export function buildGroundedContext(
  snapshot: SupplyIntelligenceSnapshot,
  request: AiAnalyzeRequest,
): Record<string, unknown> {
  const { assessments, proposals, procurements, expiry } = filterSnapshotForRequest(
    snapshot,
    request,
  );

  return {
    simulationDisclaimer: "Simulated demonstration dataset; not live clinical inventory.",
    referenceDate: snapshot.referenceDate,
    scenario: snapshot.scenario.name,
    effectiveDemandMultiplier: snapshot.effectiveDemandMultiplier,
    focus: request.focus,
    kpis: snapshot.kpis,
    urgentStockouts: assessments
      .filter((a) => a.riskLevel !== "healthy")
      .slice(0, 8)
      .map((a) => ({
        facility: a.facilityName,
        medicine: a.medicineName,
        unit: a.unit,
        netAvailableStock: a.netAvailableStock,
        reservedStock: a.reservedStock,
        dailyConsumption: a.averageDailyConsumption,
        daysRemaining: a.daysRemaining,
        predictedStockoutDate: a.predictedStockoutDate,
        riskLevel: a.riskLevel,
      })),
    redistributionProposals: proposals.slice(0, 6).map((p) => ({
      id: p.id,
      medicine: p.medicineName,
      unit: p.unit,
      source: p.sourceFacilityName,
      destination: p.destinationFacilityName,
      quantity: p.recommendedQuantity,
      transitDays: p.transitLeadTimeDays,
      donorDaysBefore: p.donorDaysBefore,
      donorDaysAfter: p.donorDaysAfter,
      recipientDaysBefore: p.recipientDaysBefore,
      recipientDaysAfter: p.recipientDaysAfter,
      wastagePreventedUnits: p.wastagePreventedUnits,
      batches: p.batchIdsUsed,
    })),
    expiryRisks: expiry.slice(0, 6).map((e) => ({
      facility: e.facilityName,
      medicine: e.medicineName,
      unit: e.unit,
      expiredQuantity: e.expiredQuantity,
      expiringWithin30Days: e.expiringWithin30DaysQuantity,
      estimatedWastage: e.estimatedWastageQuantity,
      earliestUsableExpiryDate: e.earliestUsableExpiryDate,
    })),
    procurementRecommendations: procurements.slice(0, 6).map((o) => ({
      facility: o.facilityName,
      medicine: o.medicineName,
      unit: o.unit,
      netAvailableStock: o.netAvailableStock,
      confirmedIncomingStock: o.confirmedIncomingStock,
      suggestedOrderQuantity: o.suggestedOrderQuantity,
      leadTimeDays: o.effectiveLeadTimeDays,
      recommendedOrderDate: o.recommendedOrderDate,
      priority: o.priority,
    })),
  };
}

type FallbackBuilder = (
  snapshot: SupplyIntelligenceSnapshot,
  filtered: FilteredSnapshotItems,
) => AiStructuredResponse | null;

const FALLBACK_BUILDERS: Record<AiAnalyzeRequest["focus"], FallbackBuilder> = {
  redistribution: (_snapshot, { proposals }) => {
    const top = proposals[0];
    if (!top) return null;
    return {
      summary: top.explanation,
      keyDrivers: [
        `${top.destinationFacilityName} has ${top.recipientDaysBefore ?? "N/A"} days remaining (${top.recipientRiskBefore} risk) with ${top.recipientStockBefore} ${top.unit} net stock.`,
        `${top.sourceFacilityName} holds transferable surplus above its ${top.donorSafetyStock} ${top.unit} safety floor (${top.donorDaysAfter ?? "N/A"} days remaining post-transfer).`,
        `Transit takes ${top.transitLeadTimeDays} day(s) using FEFO batch(es) ${top.batchIdsUsed.join(", ")} (earliest expiry ${top.earliestBatchExpiry}).`,
      ],
      recommendedActions: proposals
        .slice(0, 3)
        .map(
          (p) =>
            `Approve simulated transfer ${p.id}: move ${p.recommendedQuantity} ${p.unit} of ${p.medicineName} from ${p.sourceFacilityName} to ${p.destinationFacilityName}.`,
        ),
      riskNote:
        "Simulated redistribution check: donor remains above safety stock and expired batches are strictly excluded.",
    };
  },
  "expiry-risk": (_snapshot, { expiry }) => {
    const top = expiry[0];
    if (!top) return null;
    return {
      summary: `${top.medicineName} at ${top.facilityName} shows ${top.estimatedWastageQuantity} ${top.unit} estimated at expiry/wastage risk (${top.expiredQuantity} ${top.unit} already expired).`,
      keyDrivers: expiry
        .slice(0, 3)
        .map(
          (e) =>
            `${e.medicineName} at ${e.facilityName}: ${e.expiringWithin30DaysQuantity} ${e.unit} expiring within 30 days, ${e.estimatedWastageQuantity} ${e.unit} projected unused via FEFO.`,
        ),
      recommendedActions: expiry.flatMap((e) => e.recommendations).slice(0, 4),
      riskNote:
        "FEFO simulation distinguishes batches that will be consumed naturally before expiry from true wastage exposure.",
    };
  },
  procurement: (snapshot, { procurements }) => {
    const top = procurements[0];
    if (!top) return null;
    return {
      summary: `${procurements.length} replenishment order(s) required under ${snapshot.scenario.name}. Top priority: ${top.medicineName} at ${top.facilityName} (${top.suggestedOrderQuantity.toLocaleString()} ${top.unit}).`,
      keyDrivers: procurements.slice(0, 3).map((o) => o.explanation),
      recommendedActions: procurements
        .slice(0, 3)
        .map(
          (o) =>
            `Initiate ${o.priority.toUpperCase()} simulated PO for ${o.suggestedOrderQuantity.toLocaleString()} ${o.unit} of ${o.medicineName} (${o.facilityName}) by ${o.recommendedOrderDate}.`,
        ),
      riskNote:
        "Procurement quantities account for lead-time demand, 14-day planning horizon, safety stock, confirmed incoming stock, and MOQ.",
    };
  },
  "stockout-risk": (_snapshot, { assessments, proposals, procurements }) => {
    const top = assessments[0];
    if (!top) return null;
    const actions: string[] = [];
    if (proposals[0]) {
      actions.push(
        `Execute inter-facility transfer of ${proposals[0].recommendedQuantity} ${proposals[0].unit} from ${proposals[0].sourceFacilityName}.`,
      );
    }
    if (procurements[0]) {
      actions.push(
        `Place replenishment order of ${procurements[0].suggestedOrderQuantity.toLocaleString()} ${procurements[0].unit} by ${procurements[0].recommendedOrderDate}.`,
      );
    }
    actions.push("Review reserved stock allocation and monitor daily consumption trends.");
    return {
      summary: `${top.medicineName} at ${top.facilityName} is flagged as ${top.riskLevel.toUpperCase()} risk with ${top.daysRemaining ?? "N/A"} days of net stock remaining (${top.netAvailableStock} ${top.unit} available at ${top.averageDailyConsumption}/day).`,
      keyDrivers: assessments
        .slice(0, 3)
        .map(
          (a) =>
            `${a.facilityName} · ${a.medicineName}: ${a.netAvailableStock} ${a.unit} net (${a.reservedStock} reserved), projected depletion ${a.predictedStockoutDate ?? "beyond horizon"}.`,
        ),
      recommendedActions: actions,
      riskNote:
        "All depletion dates and risk classifications are computed deterministically from simulated facility records.",
    };
  },
  "executive-summary": () => null,
};

/**
 * Generates deterministic fallback analysis strictly from calculated snapshot records.
 */
export function buildDeterministicFallbackAnalysis(
  snapshot: SupplyIntelligenceSnapshot,
  request: AiAnalyzeRequest,
): AiStructuredResponse {
  const filtered = filterSnapshotForRequest(snapshot, request);
  const focusedResult = FALLBACK_BUILDERS[request.focus](snapshot, filtered);
  if (focusedResult) {
    return focusedResult;
  }

  return {
    summary: snapshot.deterministicSummary.headline,
    keyDrivers: [
      ...snapshot.deterministicSummary.topRisks.slice(0, 2),
      ...snapshot.deterministicSummary.expiryActions.slice(0, 1),
    ].slice(0, 4),
    recommendedActions: [
      ...snapshot.deterministicSummary.topTransfers.slice(0, 2),
      ...snapshot.deterministicSummary.topProcurements.slice(0, 2),
    ].slice(0, 4),
    riskNote:
      "Deterministic engine summary (live Gemini explanation unavailable or not configured). All metrics reflect simulated demonstration data.",
  };
}

function extractJsonObject(raw: string): string {
  const trimmed = raw.trim();
  const fenceMatch = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  return fenceMatch ? fenceMatch[1].trim() : trimmed;
}

/**
 * Generates an AI-grounded explanation for deterministic supply intelligence.
 * Falls back cleanly to deterministic explanations if GEMINI_API_KEY is missing,
 * Gemini returns malformed output, or the request fails/times out.
 */
export async function analyzeSupplyWithGemini(params: {
  snapshot: SupplyIntelligenceSnapshot;
  request: AiAnalyzeRequest;
  adapter?: GeminiClientAdapter;
  timeoutMs?: number;
}): Promise<AiAnalysisResult> {
  const {
    snapshot,
    request,
    adapter = defaultAdapter,
    timeoutMs = DEFAULT_TIMEOUT_MS,
  } = params;

  const apiKey = process.env.GEMINI_API_KEY?.trim();
  const model = process.env.GEMINI_MODEL?.trim() || DEFAULT_GEMINI_MODEL;
  const generatedAt = new Date().toISOString();

  if (!apiKey) {
    return {
      source: "deterministic-fallback",
      aiAvailable: false,
      model: null,
      fallbackReason:
        "GEMINI_API_KEY is not configured on the server; showing deterministic analysis.",
      generatedAt,
      focus: request.focus,
      analysis: buildDeterministicFallbackAnalysis(snapshot, request),
    };
  }

  const groundedContext = buildGroundedContext(snapshot, request);
  const prompt = [
    `Analyze the following deterministic supply-chain snapshot for focus="${request.focus}".`,
    "Explain why risks exist, why the recommended transfers or procurements are valid, and cite exact numbers from the JSON only.",
    "",
    JSON.stringify(groundedContext),
  ].join("\n");

  try {
    const rawText = await adapter.generateJson({
      apiKey,
      model,
      systemInstruction: SYSTEM_INSTRUCTION,
      prompt,
      timeoutMs,
    });

    const parsedJson = JSON.parse(extractJsonObject(rawText));
    const validated = AiStructuredResponseSchema.safeParse(parsedJson);

    if (!validated.success) {
      return {
        source: "deterministic-fallback",
        aiAvailable: false,
        model,
        fallbackReason:
          "Gemini returned malformed output; reverted to verified deterministic explanation.",
        generatedAt,
        focus: request.focus,
        analysis: buildDeterministicFallbackAnalysis(snapshot, request),
      };
    }

    return {
      source: "gemini",
      aiAvailable: true,
      model,
      generatedAt,
      focus: request.focus,
      analysis: validated.data,
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown Gemini service error";
    const isTimeout = message.toLowerCase().includes("timed out");
    return {
      source: "deterministic-fallback",
      aiAvailable: false,
      model,
      fallbackReason: isTimeout
        ? "Gemini request timed out; reverted to verified deterministic explanation."
        : "Gemini service unavailable; reverted to verified deterministic explanation.",
      generatedAt,
      focus: request.focus,
      analysis: buildDeterministicFallbackAnalysis(snapshot, request),
    };
  }
}

import { NextRequest, NextResponse } from "next/server";
import { analyzeSupplyWithGemini } from "@/lib/services/gemini";
import { checkRateLimit } from "@/lib/services/rateLimit";
import { computeSupplySnapshot } from "@/lib/services/supplyEngine";
import { AiAnalyzeRequestSchema } from "@/lib/validation/schemas";

const MAX_PAYLOAD_BYTES = 16 * 1024;

function getClientKey(request: NextRequest): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    return forwarded.split(",")[0].trim();
  }
  return request.headers.get("x-real-ip") ?? "local-client";
}

export async function POST(request: NextRequest): Promise<NextResponse> {
  const rate = checkRateLimit(getClientKey(request), 20, 60_000);
  if (!rate.allowed) {
    return NextResponse.json(
      {
        error: "Rate limit exceeded. Please wait before requesting another AI analysis.",
        retryAfterSeconds: Math.ceil(rate.resetAfterMs / 1000),
      },
      {
        status: 429,
        headers: { "Retry-After": String(Math.ceil(rate.resetAfterMs / 1000)) },
      },
    );
  }

  const contentLength = Number(request.headers.get("content-length") ?? "0");
  if (Number.isFinite(contentLength) && contentLength > MAX_PAYLOAD_BYTES) {
    return NextResponse.json(
      { error: "Request payload exceeds the 16 KB limit." },
      { status: 413 },
    );
  }

  let rawBodyText: string;
  try {
    rawBodyText = await request.text();
  } catch {
    return NextResponse.json({ error: "Unable to read request body." }, { status: 400 });
  }

  if (Buffer.byteLength(rawBodyText, "utf8") > MAX_PAYLOAD_BYTES) {
    return NextResponse.json(
      { error: "Request payload exceeds the 16 KB limit." },
      { status: 413 },
    );
  }

  let jsonBody: unknown;
  try {
    jsonBody = rawBodyText.length > 0 ? JSON.parse(rawBodyText) : {};
  } catch {
    return NextResponse.json({ error: "Malformed JSON request body." }, { status: 400 });
  }

  const parsed = AiAnalyzeRequestSchema.safeParse(jsonBody);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "Invalid AI analysis request parameters.",
        details: parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`),
      },
      { status: 400 },
    );
  }

  const snapshot = computeSupplySnapshot({
    scenarioId: parsed.data.scenarioId,
    overrides: {
      demandMultiplier: parsed.data.demandMultiplier,
      approvedTransferIds: parsed.data.approvedTransferIds,
    },
  });

  const result = await analyzeSupplyWithGemini({
    snapshot,
    request: parsed.data,
  });

  return NextResponse.json(result);
}

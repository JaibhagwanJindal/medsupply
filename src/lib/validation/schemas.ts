import { z } from "zod";

export const ScenarioIdSchema = z.enum(["normal", "demand-surge", "supplier-delay"]);

export const SimulationQuerySchema = z.object({
  scenario: ScenarioIdSchema.optional().default("normal"),
  facilityId: z.string().max(64).optional(),
  medicineId: z.string().max(64).optional(),
  demandMultiplier: z.coerce.number().min(0.2).max(5).optional(),
  leadTimeExtraDays: z.coerce.number().int().min(0).max(30).optional(),
  approvedTransferIds: z.string().max(1000).optional(),
  rejectedTransferIds: z.string().max(1000).optional(),
});

export const AiAnalyzeFocusSchema = z.enum([
  "executive-summary",
  "stockout-risk",
  "redistribution",
  "expiry-risk",
  "procurement",
]);

export const AiAnalyzeRequestSchema = z.object({
  scenarioId: ScenarioIdSchema.default("normal"),
  focus: AiAnalyzeFocusSchema.default("executive-summary"),
  facilityId: z.string().max(64).optional(),
  medicineId: z.string().max(64).optional(),
  proposalId: z.string().max(80).optional(),
  demandMultiplier: z.number().min(0.2).max(5).optional(),
  approvedTransferIds: z.array(z.string().max(80)).max(30).optional(),
});

export const AiStructuredResponseSchema = z.object({
  summary: z.string().min(10).max(1200),
  keyDrivers: z.array(z.string().min(3).max(400)).min(1).max(6),
  recommendedActions: z.array(z.string().min(3).max(400)).min(1).max(6),
  riskNote: z.string().min(3).max(500),
});

export type AiAnalyzeRequest = z.infer<typeof AiAnalyzeRequestSchema>;
export type AiStructuredResponse = z.infer<typeof AiStructuredResponseSchema>;

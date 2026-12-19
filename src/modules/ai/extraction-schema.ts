import { z } from "zod";
import { ClaimTypeSchema } from "@/lib/validation/common.schema";

export const AIExtractedClaimItemSchema = z
  .object({
    claim_id: z.string().min(1),
    field: z.string().min(1).max(100),
    value: z.union([z.string(), z.number(), z.boolean(), z.null()]),
    claim_type: ClaimTypeSchema,
    source_text: z.string().min(1).max(1000),
    verified: z.literal(false).default(false),
    confidence: z.number().min(0).max(1).optional(),
    referenced_authority: z.string().max(120).optional(),
    referenced_dates: z.array(z.string().max(64)).optional(),
    warnings: z.array(z.string().max(300)).optional(),
  })
  .strict();

export const AIExtractionPayloadSchema = z
  .object({
    claims: z.array(AIExtractedClaimItemSchema).max(50),
    extraction_warnings: z.array(z.string().max(300)).default([]),
    detected_injection_attempt: z.boolean().default(false),
  })
  .strict();

export type AIExtractionPayload = z.infer<typeof AIExtractionPayloadSchema>;

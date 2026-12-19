import type { AICompletionClient } from "@/lib/openai/client";
import { parseAndNormalizeClaims, type NormalizedClaim } from "@/modules/claims/claim-parser";
import {
  CLAIM_EXTRACTION_SYSTEM_PROMPT,
  EXTRACTION_PROMPT_VERSION,
  detectPromptInjectionPatterns,
  wrapUntrustedCustomerMessage,
} from "./extraction-prompt";
import { AIExtractionPayloadSchema } from "./extraction-schema";

const MAX_INPUT_LENGTH = 10_000;

export interface ExtractionMetadata {
  model: string;
  prompt_version: string;
  duration_ms: number;
  raw_claim_count: number;
  rejected_claim_count: number;
  detected_injection_attempt: boolean;
  extraction_warnings: string[];
}

export type ClaimExtractionResult =
  | {
      success: true;
      preserved_message: string;
      claims: NormalizedClaim[];
      metadata: ExtractionMetadata;
    }
  | {
      success: false;
      error_code: "VALIDATION_ERROR" | "AI_PROVIDER_ERROR" | "AI_EXTRACTION_ERROR";
      error_message: string;
      preserved_message: string;
      claims: [];
      metadata: ExtractionMetadata;
    };

/**
 * Extracts structured claims from an untrusted customer message.
 * - Enforces input bounds and prompt-injection isolation.
 * - Validates AI JSON output with Zod.
 * - Normalizes claims with `verified: false` guaranteed.
 * - Never throws unhandled errors; returns controlled failure on AI outage or malformed JSON.
 */
export async function extractClaimsFromMessage(
  customerMessage: string,
  completionClient?: AICompletionClient,
): Promise<ClaimExtractionResult> {
  const startTime = Date.now();
  const trimmed = customerMessage.trim();
  const patternWarnings = detectPromptInjectionPatterns(trimmed);

  const baseMeta = (model = "unknown"): ExtractionMetadata => ({
    model,
    prompt_version: EXTRACTION_PROMPT_VERSION,
    duration_ms: Date.now() - startTime,
    raw_claim_count: 0,
    rejected_claim_count: 0,
    detected_injection_attempt: patternWarnings.length > 0,
    extraction_warnings: [...patternWarnings],
  });

  if (!trimmed || trimmed.length > MAX_INPUT_LENGTH) {
    return {
      success: false,
      error_code: "VALIDATION_ERROR",
      error_message: !trimmed
        ? "Customer message cannot be empty."
        : `Customer message exceeds ${MAX_INPUT_LENGTH} characters.`,
      preserved_message: customerMessage,
      claims: [],
      metadata: baseMeta(),
    };
  }

  let client = completionClient;
  if (!client) {
    try {
      const { createOpenAICompletionClient } = await import("@/lib/openai/client");
      client = createOpenAICompletionClient();
    } catch (err) {
      return {
        success: false,
        error_code: "AI_PROVIDER_ERROR",
        error_message: err instanceof Error ? err.message : "OpenAI client initialization failed.",
        preserved_message: customerMessage,
        claims: [],
        metadata: baseMeta(),
      };
    }
  }

  let rawText = "";
  let modelName = "unknown";
  try {
    const completion = await client.completeJson({
      systemPrompt: CLAIM_EXTRACTION_SYSTEM_PROMPT,
      userContent: wrapUntrustedCustomerMessage(trimmed),
    });
    rawText = completion.rawText;
    modelName = completion.model;
  } catch (err) {
    return {
      success: false,
      error_code: "AI_PROVIDER_ERROR",
      error_message: err instanceof Error ? err.message : "AI provider request failed.",
      preserved_message: customerMessage,
      claims: [],
      metadata: baseMeta(modelName),
    };
  }

  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(rawText);
  } catch {
    return {
      success: false,
      error_code: "AI_EXTRACTION_ERROR",
      error_message: "AI returned malformed JSON.",
      preserved_message: customerMessage,
      claims: [],
      metadata: baseMeta(modelName),
    };
  }

  // Force verified: false on every claim before strict schema validation?
  // No — validate strictly FIRST so we detect if the model violated schema by returning verified: true!
  const validated = AIExtractionPayloadSchema.safeParse(parsedJson);
  if (!validated.success) {
    return {
      success: false,
      error_code: "AI_EXTRACTION_ERROR",
      error_message: `AI output failed schema validation: ${validated.error.issues[0]?.message ?? "invalid structure"}`,
      preserved_message: customerMessage,
      claims: [],
      metadata: baseMeta(modelName),
    };
  }

  const { claims, rejectedCount } = parseAndNormalizeClaims(validated.data.claims);

  const combinedWarnings = [
    ...patternWarnings,
    ...validated.data.extraction_warnings,
  ];

  return {
    success: true,
    preserved_message: customerMessage,
    claims,
    metadata: {
      model: modelName,
      prompt_version: EXTRACTION_PROMPT_VERSION,
      duration_ms: Date.now() - startTime,
      raw_claim_count: validated.data.claims.length,
      rejected_claim_count: rejectedCount,
      detected_injection_attempt:
        validated.data.detected_injection_attempt || patternWarnings.length > 0,
      extraction_warnings: combinedWarnings,
    },
  };
}

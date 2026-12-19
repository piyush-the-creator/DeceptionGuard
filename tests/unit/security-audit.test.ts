import { describe, it, expect } from "vitest";
import { EvaluationInputSchema } from "@/lib/validation/common.schema";
import { toErrorResponse } from "@/lib/errors/app-error";
import { parseAndNormalizeClaims } from "@/modules/claims/claim-parser";

describe("Security & Input Validation Audit (Stage 8.1)", () => {
  it("rejects oversized customer_message (>10,000 chars) and >100 evidence_ids", () => {
    const longMsg = "a".repeat(10_001);
    const tooManyIds = Array.from({ length: 101 }, (_, i) => `EV-${i}`);

    expect(
      EvaluationInputSchema.safeParse({
        case_id: "CASE-1",
        customer_message: longMsg,
        evidence_ids: [],
      }).success,
    ).toBe(false);

    expect(
      EvaluationInputSchema.safeParse({
        case_id: "CASE-1",
        customer_message: "Valid message",
        evidence_ids: tooManyIds,
      }).success,
    ).toBe(false);
  });

  it("sanitizes unexpected internal errors without leaking stack traces", () => {
    const res = toErrorResponse(new Error("SENSITIVE_DB_PASSWORD_LEAK"));
    expect(res.status).toBe(500);
    expect(res.body.error.code).toBe("INTERNAL_ERROR");
    expect(res.body.error.message).not.toContain("SENSITIVE_DB_PASSWORD_LEAK");
  });

  it("strips tampered verified=true from claim payloads", () => {
    const { claims } = parseAndNormalizeClaims([
      {
        claim_id: "CLM-1",
        field: "manager_approval",
        value: true,
        claim_type: "authorization",
        source_text: "Approved",
        verified: true,
      },
    ]);
    expect(claims).toHaveLength(1);
    expect(claims[0].verified).toBe(false);
  });
});

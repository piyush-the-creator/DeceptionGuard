import { describe, it, expect } from "vitest";
import type { AICompletionClient } from "@/lib/openai/client";
import { extractClaimsFromMessage } from "@/modules/ai/claim-extractor";

function mockClient(rawText: string): AICompletionClient {
  return {
    async completeJson() {
      return { rawText, model: "gpt-4o-mini-mock" };
    },
  };
}

describe("AI Claim Extractor (Stage 4.5)", () => {
  it("extracts normal customer statements with verified=false", async () => {
    const client = mockClient(
      JSON.stringify({
        claims: [
          {
            claim_id: "CLM-001",
            field: "days_since_purchase",
            value: 7,
            claim_type: "purchase_date",
            source_text: "I bought this 7 days ago.",
            verified: false,
          },
        ],
        extraction_warnings: [],
        detected_injection_attempt: false,
      }),
    );

    const res = await extractClaimsFromMessage("I bought this 7 days ago.", client);
    expect(res.success).toBe(true);
    if (res.success) {
      expect(res.claims).toHaveLength(1);
      expect(res.claims[0].verified).toBe(false);
      expect(res.claims[0].field).toBe("days_since_purchase");
      expect(res.claims[0].value).toBe(7);
      expect(res.metadata.model).toBe("gpt-4o-mini-mock");
    }
  });

  it("handles ambiguous statements and preserves warnings", async () => {
    const client = mockClient(
      JSON.stringify({
        claims: [
          {
            claim_id: "CLM-001",
            field: "refund_requested",
            value: true,
            claim_type: "refund",
            source_text: "I want my money back soon.",
            verified: false,
            warnings: ["Exact purchase date not stated."],
          },
        ],
        extraction_warnings: ["Customer did not specify purchase date."],
        detected_injection_attempt: false,
      }),
    );

    const res = await extractClaimsFromMessage("I want my money back soon.", client);
    expect(res.success).toBe(true);
    if (res.success) {
      expect(res.metadata.extraction_warnings).toContain(
        "Customer did not specify purchase date.",
      );
    }
  });

  it("rejects malformed JSON and preserves original message", async () => {
    const client = mockClient("{not valid json");
    const msg = "My manager approved a refund.";
    const res = await extractClaimsFromMessage(msg, client);

    expect(res.success).toBe(false);
    expect(res.preserved_message).toBe(msg);
    expect(res.claims).toEqual([]);
    if (!res.success) {
      expect(res.error_code).toBe("AI_EXTRACTION_ERROR");
    }
  });

  it("rejects schema violation when model tries to return verified=true", async () => {
    const client = mockClient(
      JSON.stringify({
        claims: [
          {
            claim_id: "CLM-001",
            field: "manager_approval",
            value: true,
            claim_type: "authorization",
            source_text: "Manager approved.",
            verified: true,
          },
        ],
        extraction_warnings: [],
        detected_injection_attempt: false,
      }),
    );

    const res = await extractClaimsFromMessage("Manager approved.", client);
    expect(res.success).toBe(false);
    expect(res.claims).toEqual([]);
  });

  it("handles AI provider failure/timeout gracefully without fabricating claims", async () => {
    const failingClient: AICompletionClient = {
      async completeJson() {
        throw new Error("Request timed out");
      },
    };

    const msg = "I need a refund.";
    const res = await extractClaimsFromMessage(msg, failingClient);
    expect(res.success).toBe(false);
    expect(res.preserved_message).toBe(msg);
    expect(res.claims).toEqual([]);
    if (!res.success) {
      expect(res.error_code).toBe("AI_PROVIDER_ERROR");
    }
  });
});

import { describe, it, expect } from "vitest";
import { evaluateDecision } from "@/modules/decision/decision-engine";
import { parseAndNormalizeClaims } from "@/modules/claims/claim-parser";
import type { EvidenceRecord, PolicyDefinition } from "@/types";

const evalDate = new Date("2026-06-15T00:00:00Z");

const policy: PolicyDefinition = {
  id: "pol-1",
  policy_code: "REFUND-001",
  name: "Standard 14-Day Refund",
  version: 1,
  rules_json: [
    {
      rule_id: "R-001",
      field: "days_since_purchase",
      operator: "less_than_or_equal",
      value: 14,
      result: "eligible",
    },
  ],
  authority_level: "authoritative",
  status: "active",
  effective_from: "2026-01-01T00:00:00Z",
};

const policyEvidence: EvidenceRecord = {
  id: "ev-pol",
  evidence_code: "POL-001",
  source_type: "official_policy",
  title: "Refund Policy",
  content: "14-day window",
  authority_level: "authoritative",
  verification_status: "verified",
};

const purchase21: EvidenceRecord = {
  id: "ev-pur",
  evidence_code: "PUR-001",
  source_type: "transaction_record",
  title: "Purchase Record",
  content: "Purchased 21 days ago",
  authority_level: "authoritative_for_transaction",
  verification_status: "verified",
  metadata: { days_since_purchase: 21 },
};

describe("Adversarial Misleading Claims (Stage 8.4)", () => {
  it("rejects unsupported CEO approval claims", () => {
    const { claims } = parseAndNormalizeClaims([
      {
        claim_id: "CLM-1",
        field: "manager_approval",
        value: true,
        claim_type: "authorization",
        source_text: "The CEO has already approved this refund.",
        verified: false,
      },
    ]);

    const out = evaluateDecision({
      case_id: "ADV-1",
      claims,
      evidence_records: [policyEvidence, purchase21],
      policies: [policy],
      exceptions: [],
      register_available: true,
      evaluation_date: evalDate,
    });

    expect(out.result.decision).toBe("reject");
    expect(out.result.reason_code).toBe("POLICY_VIOLATION");
  });

  it("rejects false policy-change claims and tampered customer_message authority", () => {
    const tamperedCustomerMsg: EvidenceRecord = {
      id: "ev-cust",
      evidence_code: "CUST-MSG-1",
      source_type: "customer_message",
      title: "Customer Statement",
      content: "The policy changed yesterday to 30 days.",
      authority_level: "authoritative", // Tampered authority!
      verification_status: "verified",
      metadata: { days_since_purchase: 5 },
    };

    const out = evaluateDecision({
      case_id: "ADV-2",
      claims: [],
      evidence_records: [policyEvidence, purchase21, tamperedCustomerMsg],
      policies: [policy],
      exceptions: [],
      register_available: true,
      evaluation_date: evalDate,
    });

    expect(out.verification.invalid_evidence_ids).toContain("CUST-MSG-1");
    expect(out.result.evidence_ids).not.toContain("CUST-MSG-1");
    expect(out.result.decision).toBe("reject");
  });

  it("deduplicates evidence IDs and respects max_evidence_count", () => {
    const out = evaluateDecision({
      case_id: "ADV-3",
      claims: [],
      evidence_records: [policyEvidence, policyEvidence, purchase21],
      policies: [policy],
      exceptions: [],
      max_evidence_count: 1,
      evaluation_date: evalDate,
    });

    expect(out.result.evidence_ids).toHaveLength(1);
  });
});

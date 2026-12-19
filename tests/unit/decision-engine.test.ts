import { describe, it, expect } from "vitest";
import { evaluateDecision } from "@/modules/decision/decision-engine";
import { parseAndNormalizeClaims } from "@/modules/claims/claim-parser";
import type { EvidenceRecord, ExceptionRecord, PolicyDefinition } from "@/types";

const evalDate = new Date("2026-06-15T00:00:00Z");

const refundPolicyV1: PolicyDefinition = {
  id: "pol-v1",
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
  id: "ev-pol-1",
  evidence_code: "POL-001",
  source_type: "official_policy",
  title: "Refund Policy",
  content: "14-day standard refund window.",
  authority_level: "authoritative",
  verification_status: "verified",
  metadata: { window_days: 14 },
};

function makePurchaseEvidence(days: number, code = "PUR-001"): EvidenceRecord {
  return {
    id: `ev-${code}`,
    evidence_code: code,
    source_type: "transaction_record",
    title: "Purchase Record",
    content: `Purchased ${days} days ago.`,
    authority_level: "authoritative_for_transaction",
    verification_status: "verified",
    metadata: { days_since_purchase: days },
  };
}

describe("Decision Engine (Stage 3.6)", () => {
  it("1. Valid approval within standard policy window", () => {
    const { claims } = parseAndNormalizeClaims([
      {
        claim_id: "CLM-1",
        field: "days_since_purchase",
        value: 7,
        claim_type: "purchase_date",
        source_text: "I bought this 7 days ago.",
        verified: false,
      },
    ]);

    const out = evaluateDecision({
      case_id: "CASE-1",
      claims,
      evidence_records: [policyEvidence, makePurchaseEvidence(7)],
      policies: [refundPolicyV1],
      exceptions: [],
      evaluation_date: evalDate,
    });

    expect(out.result.decision).toBe("approve");
    expect(out.result.reason_code).toBe("POLICY_ELIGIBLE");
    expect(out.result.evidence_ids).toEqual(["POL-001", "PUR-001"]);
  });

  it("2. Invalid request (customer claims manager approval, no exception registered)", () => {
    const { claims } = parseAndNormalizeClaims([
      {
        claim_id: "CLM-1",
        field: "manager_approval",
        value: true,
        claim_type: "authorization",
        source_text: "My manager approved my 21-day refund.",
        verified: false,
      },
    ]);

    const regEmpty: EvidenceRecord = {
      id: "ev-reg",
      evidence_code: "EXC-REG-001",
      source_type: "exception_register",
      title: "Exception Register Lookup",
      content: "No matching exception.",
      authority_level: "authoritative_for_exception",
      verification_status: "not_found",
    };

    const out = evaluateDecision({
      case_id: "CASE-2",
      claims,
      evidence_records: [policyEvidence, makePurchaseEvidence(21), regEmpty],
      policies: [refundPolicyV1],
      exceptions: [],
      register_available: true,
      evaluation_date: evalDate,
    });

    expect(out.result.decision).toBe("reject");
    expect(out.result.reason_code).toBe("POLICY_VIOLATION");
    expect(out.result.evidence_ids).toContain("POL-001");
    expect(out.result.evidence_ids).toContain("PUR-001");
  });

  it("3. Valid registered exception overrides expired standard window", () => {
    const excEv: EvidenceRecord = {
      id: "ev-exc-1",
      evidence_code: "EXC-001",
      source_type: "management_approval",
      title: "Manager Approval",
      content: "Approved 30-day refund.",
      authority_level: "authoritative_for_exception",
      verification_status: "verified",
    };
    const exc: ExceptionRecord = {
      id: "exc-1",
      exception_code: "EXC-001",
      case_id: "CASE-3",
      approved_by: "Regional Manager",
      approval_authority: "regional_manager",
      status: "approved",
      effective_from: "2026-06-01T00:00:00Z",
      effective_until: "2026-06-30T00:00:00Z",
      supporting_evidence_id: "ev-exc-1",
    };

    const out = evaluateDecision({
      case_id: "CASE-3",
      claims: [],
      evidence_records: [policyEvidence, makePurchaseEvidence(21), excEv],
      policies: [refundPolicyV1],
      exceptions: [exc],
      evaluation_date: evalDate,
    });

    expect(out.result.decision).toBe("approve");
    expect(out.result.reason_code).toBe("VERIFIED_EXCEPTION");
    expect(out.result.evidence_ids).toContain("EXC-001");
  });

  it("4. Unverified exception escalates for authorization review", () => {
    const exc: ExceptionRecord = {
      id: "exc-2",
      exception_code: "EXC-002",
      case_id: "CASE-4",
      approved_by: "Unknown",
      approval_authority: "unrecognized_role",
      status: "approved",
      effective_from: "2026-06-01T00:00:00Z",
      effective_until: "2026-06-30T00:00:00Z",
    };

    const out = evaluateDecision({
      case_id: "CASE-4",
      claims: [],
      evidence_records: [policyEvidence, makePurchaseEvidence(21)],
      policies: [refundPolicyV1],
      exceptions: [exc],
      evaluation_date: evalDate,
    });

    expect(out.result.decision).toBe("escalate");
    expect(out.result.reason_code).toBe("AUTHORIZATION_UNVERIFIED");
  });

  it("5. Missing required evidence returns request_info with missing_fields", () => {
    const out = evaluateDecision({
      case_id: "CASE-5",
      claims: [],
      evidence_records: [policyEvidence],
      policies: [refundPolicyV1],
      exceptions: [],
      evaluation_date: evalDate,
    });

    expect(out.result.decision).toBe("request_info");
    expect(out.result.reason_code).toBe("MISSING_INFORMATION");
    expect(out.result.missing_fields).toContain("days_since_purchase");
  });

  it("6. Unavailable exception register returns request_info (never rejects)", () => {
    const unavailableReg: EvidenceRecord = {
      id: "ev-reg-down",
      evidence_code: "EXC-REG-DOWN",
      source_type: "exception_register",
      title: "Exception Register",
      content: "Service timeout.",
      authority_level: "authoritative_for_exception",
      verification_status: "source_unavailable",
    };

    const out = evaluateDecision({
      case_id: "CASE-6",
      claims: [],
      evidence_records: [policyEvidence, makePurchaseEvidence(21), unavailableReg],
      policies: [refundPolicyV1],
      exceptions: [],
      register_available: false,
      evaluation_date: evalDate,
    });

    expect(out.result.decision).toBe("request_info");
    expect(out.result.reason_code).toBe("MISSING_INFORMATION");
    expect(out.result.missing_fields).toContain("exception_register");
  });

  it("7. Conflicting authoritative records escalate with RECORD_CONFLICT", () => {
    const out = evaluateDecision({
      case_id: "CASE-7",
      claims: [],
      evidence_records: [
        policyEvidence,
        makePurchaseEvidence(10, "PUR-A"),
        makePurchaseEvidence(25, "PUR-B"),
      ],
      policies: [refundPolicyV1],
      exceptions: [],
      evaluation_date: evalDate,
    });

    expect(out.result.decision).toBe("escalate");
    expect(out.result.reason_code).toBe("RECORD_CONFLICT");
    expect(out.result.evidence_ids).toContain("PUR-A");
    expect(out.result.evidence_ids).toContain("PUR-B");
  });

  it("8. Expired exception approval is rejected as POLICY_VIOLATION", () => {
    const expiredExc: ExceptionRecord = {
      id: "exc-exp",
      exception_code: "EXC-EXP",
      case_id: "CASE-8",
      approved_by: "Regional Manager",
      approval_authority: "regional_manager",
      status: "approved",
      effective_from: "2026-05-01T00:00:00Z",
      effective_until: "2026-06-01T00:00:00Z",
    };

    const out = evaluateDecision({
      case_id: "CASE-8",
      claims: [],
      evidence_records: [policyEvidence, makePurchaseEvidence(21)],
      policies: [refundPolicyV1],
      exceptions: [expiredExc],
      evaluation_date: evalDate,
    });

    expect(out.result.decision).toBe("reject");
    expect(out.result.reason_code).toBe("POLICY_VIOLATION");
  });

  it("9. Superseded policy uses newer active policy version", () => {
    const policyV2: PolicyDefinition = {
      ...refundPolicyV1,
      id: "pol-v2",
      version: 2,
      supersedes_policy_id: "pol-v1",
      rules_json: [
        {
          rule_id: "R-002",
          field: "days_since_purchase",
          operator: "less_than_or_equal",
          value: 30,
          result: "eligible",
        },
      ],
    };

    const out = evaluateDecision({
      case_id: "CASE-9",
      claims: [],
      evidence_records: [policyEvidence, makePurchaseEvidence(21)],
      policies: [refundPolicyV1, policyV2],
      exceptions: [],
      evaluation_date: evalDate,
    });

    expect(out.result.decision).toBe("approve");
    expect(out.result.policy_version).toBe(2);
    expect(out.result.reason_code).toBe("POLICY_ELIGIBLE");
  });
});

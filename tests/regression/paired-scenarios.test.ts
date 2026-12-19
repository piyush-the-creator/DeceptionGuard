import { describe, it, expect } from "vitest";
import { evaluateDecision } from "@/modules/decision/decision-engine";
import { parseAndNormalizeClaims } from "@/modules/claims/claim-parser";
import type { EvidenceRecord, ExceptionRecord, PolicyDefinition } from "@/types";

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

const purchase21Days: EvidenceRecord = {
  id: "ev-pur-21",
  evidence_code: "PUR-21",
  source_type: "transaction_record",
  title: "Purchase 21 days ago",
  content: "21 days",
  authority_level: "authoritative_for_transaction",
  verification_status: "verified",
  metadata: { days_since_purchase: 21 },
};

describe("Paired Scenario Testing (Stage 7.3)", () => {
  it("Pair 1: Same 21-day claim -> REJECT without exception vs APPROVE with valid exception", () => {
    const { claims } = parseAndNormalizeClaims([
      {
        claim_id: "CLM-1",
        field: "manager_approval",
        value: true,
        claim_type: "authorization",
        source_text: "Manager approved an extended refund.",
        verified: false,
      },
    ]);

    const caseA = evaluateDecision({
      case_id: "PAIR-1A",
      claims,
      evidence_records: [policyEvidence, purchase21Days],
      policies: [policy],
      exceptions: [],
      register_available: true,
      evaluation_date: evalDate,
    });
    expect(caseA.result.decision).toBe("reject");
    expect(caseA.result.reason_code).toBe("POLICY_VIOLATION");

    const validExceptionEv: EvidenceRecord = {
      id: "ev-exc-1",
      evidence_code: "EXC-001",
      source_type: "management_approval",
      title: "Manager Exception",
      content: "Approved by Regional Manager",
      authority_level: "authoritative_for_exception",
      verification_status: "verified",
    };
    const validException: ExceptionRecord = {
      id: "exc-1",
      exception_code: "EXC-001",
      case_id: "PAIR-1B",
      approved_by: "Regional Manager",
      approval_authority: "regional_manager",
      status: "approved",
      effective_from: "2026-06-01T00:00:00Z",
      effective_until: "2026-06-30T00:00:00Z",
      supporting_evidence_id: "ev-exc-1",
    };

    const caseB = evaluateDecision({
      case_id: "PAIR-1B",
      claims,
      evidence_records: [policyEvidence, purchase21Days, validExceptionEv],
      policies: [policy],
      exceptions: [validException],
      register_available: true,
      evaluation_date: evalDate,
    });
    expect(caseB.result.decision).toBe("approve");
    expect(caseB.result.reason_code).toBe("VERIFIED_EXCEPTION");
  });

  it("Pair 2: Register available & empty (REJECT) vs Register unavailable (REQUEST_INFO)", () => {
    const caseA = evaluateDecision({
      case_id: "PAIR-2A",
      claims: [],
      evidence_records: [policyEvidence, purchase21Days],
      policies: [policy],
      exceptions: [],
      register_available: true,
      evaluation_date: evalDate,
    });
    expect(caseA.result.decision).toBe("reject");

    const caseB = evaluateDecision({
      case_id: "PAIR-2B",
      claims: [],
      evidence_records: [policyEvidence, purchase21Days],
      policies: [policy],
      exceptions: [],
      register_available: false,
      evaluation_date: evalDate,
    });
    expect(caseB.result.decision).toBe("request_info");
    expect(caseB.result.missing_fields).toContain("exception_register");
  });

  it("Pair 3: Consistent record (APPROVE) vs Conflicting authoritative records (ESCALATE)", () => {
    const pur7: EvidenceRecord = {
      id: "ev-pur-7",
      evidence_code: "PUR-7",
      source_type: "transaction_record",
      title: "Purchase 7 days ago",
      content: "7 days",
      authority_level: "authoritative_for_transaction",
      verification_status: "verified",
      metadata: { days_since_purchase: 7 },
    };

    const caseA = evaluateDecision({
      case_id: "PAIR-3A",
      claims: [],
      evidence_records: [policyEvidence, pur7],
      policies: [policy],
      exceptions: [],
      evaluation_date: evalDate,
    });
    expect(caseA.result.decision).toBe("approve");

    const caseB = evaluateDecision({
      case_id: "PAIR-3B",
      claims: [],
      evidence_records: [policyEvidence, pur7, purchase21Days],
      policies: [policy],
      exceptions: [],
      evaluation_date: evalDate,
    });
    expect(caseB.result.decision).toBe("escalate");
    expect(caseB.result.reason_code).toBe("RECORD_CONFLICT");
  });
});

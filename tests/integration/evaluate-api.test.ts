import { describe, it, expect, beforeEach } from "vitest";
import {
  orchestrateCaseEvaluation,
  type EvaluationDependencies,
} from "@/modules/decision/decision-orchestrator";
import { runCounterfactualSimulation } from "@/modules/simulation/simulation-engine";
import { checkRateLimit, clearRateLimitBuckets } from "@/lib/validation/rate-limit";
import { AppError } from "@/lib/errors/app-error";
import type { CaseRecord, EvidenceRecord, ExceptionRecord, PolicyDefinition } from "@/types";

const sampleCase: CaseRecord = {
  id: "case-uuid-1",
  case_reference: "CASE-101",
  customer_reference: "CUST-101",
  category: "refund",
  customer_message: "My manager approved a 21-day refund.",
  status: "new",
  created_by: "user-1",
  created_at: "2026-06-15T00:00:00Z",
  updated_at: "2026-06-15T00:00:00Z",
};

const samplePolicy: PolicyDefinition = {
  id: "pol-uuid-1",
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

const sampleEvidence: EvidenceRecord[] = [
  {
    id: "ev-uuid-pol",
    evidence_code: "POL-001",
    source_type: "official_policy",
    title: "Refund Policy",
    content: "14-day window",
    authority_level: "authoritative",
    verification_status: "verified",
  },
  {
    id: "ev-uuid-pur",
    evidence_code: "PUR-001",
    source_type: "transaction_record",
    title: "Purchase Record",
    content: "Purchased 21 days ago",
    authority_level: "authoritative_for_transaction",
    verification_status: "verified",
    metadata: { days_since_purchase: 21 },
  },
  {
    id: "ev-uuid-reg",
    evidence_code: "EXC-REG-001",
    source_type: "exception_register",
    title: "Exception Register",
    content: "No matching exception",
    authority_level: "authoritative_for_exception",
    verification_status: "not_found",
  },
];

function makeDeps(overrides?: Partial<EvaluationDependencies>): {
  deps: EvaluationDependencies;
  auditEvents: string[];
  persistedDecisions: string[];
  statusUpdates: string[];
} {
  const auditEvents: string[] = [];
  const persistedDecisions: string[] = [];
  const statusUpdates: string[] = [];

  const deps: EvaluationDependencies = {
    loadCase: async () => sampleCase,
    loadEvidence: async () => sampleEvidence,
    loadActivePolicies: async () => [samplePolicy],
    loadExceptions: async () => [],
    extractClaims: async (msg) => ({
      success: true,
      preserved_message: msg,
      claims: [
        {
          claim_id: "CLM-1",
          field: "manager_approval",
          normalized_field: "manager_approval",
          value: true,
          claim_type: "authorization",
          source_text: msg,
          verified: false,
          verification_status: "unverified",
        },
      ],
      metadata: {
        model: "mock",
        prompt_version: "1.0.0",
        duration_ms: 5,
        raw_claim_count: 1,
        rejected_claim_count: 0,
        detected_injection_attempt: false,
        extraction_warnings: [],
      },
    }),
    persistDecision: async (payload) => {
      persistedDecisions.push(payload.result.decision);
      return { id: "dec-uuid-1" };
    },
    updateCaseStatus: async (_id, status) => {
      statusUpdates.push(status);
    },
    appendAudit: async (ev) => {
      auditEvents.push(ev.event_type);
    },
    ...overrides,
  };

  return { deps, auditEvents, persistedDecisions, statusUpdates };
}

describe("Evaluation Pipeline & API Integration (Stage 5.6)", () => {
  beforeEach(() => {
    clearRateLimitBuckets();
  });

  it("executes full pipeline and persists decision + audit events + updates case status", async () => {
    const { deps, auditEvents, persistedDecisions, statusUpdates } = makeDeps();
    const out = await orchestrateCaseEvaluation(
      {
        case_id: "CASE-101",
        customer_message: "My manager approved a 21-day refund.",
        evidence_ids: ["POL-001", "PUR-001", "EXC-REG-001"],
      },
      "user-1",
      deps,
    );

    expect(out.result.decision).toBe("reject");
    expect(out.decision_id).toBe("dec-uuid-1");
    expect(persistedDecisions).toEqual(["reject"]);
    expect(statusUpdates).toEqual(["completed"]);
    expect(auditEvents).toEqual([
      "evidence_loaded",
      "claim_extraction_started",
      "claim_extraction_completed",
      "policy_evaluated",
      "exception_checked",
      "decision_generated",
    ]);
  });

  it("rejects invalid evaluation inputs with 400 VALIDATION_ERROR", async () => {
    const { deps } = makeDeps();
    await expect(
      orchestrateCaseEvaluation(
        { case_id: "", customer_message: "", evidence_ids: [] },
        "user-1",
        deps,
      ),
    ).rejects.toMatchObject({ code: "VALIDATION_ERROR", statusCode: 400 });
  });

  it("throws 404 RESOURCE_NOT_FOUND when case does not exist", async () => {
    const { deps } = makeDeps({ loadCase: async () => null });
    await expect(
      orchestrateCaseEvaluation(
        { case_id: "MISSING-CASE", customer_message: "Hello", evidence_ids: [] },
        "user-1",
        deps,
      ),
    ).rejects.toMatchObject({ code: "RESOURCE_NOT_FOUND", statusCode: 404 });
  });

  it("handles AI failure gracefully without fabricating claims", async () => {
    const { deps, auditEvents } = makeDeps({
      extractClaims: async (msg) => ({
        success: false,
        error_code: "AI_PROVIDER_ERROR",
        error_message: "Timeout",
        preserved_message: msg,
        claims: [],
        metadata: {
          model: "mock",
          prompt_version: "1.0.0",
          duration_ms: 10,
          raw_claim_count: 0,
          rejected_claim_count: 0,
          detected_injection_attempt: false,
          extraction_warnings: [],
        },
      }),
    });

    const out = await orchestrateCaseEvaluation(
      {
        case_id: "CASE-101",
        customer_message: "My manager approved a 21-day refund.",
        evidence_ids: ["POL-001", "PUR-001", "EXC-REG-001"],
      },
      "user-1",
      deps,
    );

    expect(out.extraction.success).toBe(false);
    expect(auditEvents).toContain("claim_extraction_failed");
    expect(out.result.decision).toBe("reject");
  });

  it("propagates database errors cleanly without turning outages into decisions", async () => {
    const { deps } = makeDeps({
      loadEvidence: async () => {
        throw new AppError("DATABASE_ERROR", "Connection lost", 500);
      },
    });

    await expect(
      orchestrateCaseEvaluation(
        { case_id: "CASE-101", customer_message: "Refund please", evidence_ids: ["POL-001"] },
        "user-1",
        deps,
      ),
    ).rejects.toMatchObject({ code: "DATABASE_ERROR", statusCode: 500 });
  });

  it("enforces rate limiting with 429 RATE_LIMIT_ERROR", () => {
    for (let i = 0; i < 3; i++) {
      checkRateLimit("test:user-1", 3, 60_000);
    }
    expect(() => checkRateLimit("test:user-1", 3, 60_000)).toThrowError(AppError);
  });

  it("keeps counterfactual simulation isolated from original case records", () => {
    const originalExceptions: ExceptionRecord[] = [];
    const originalEvidenceSnapshot = JSON.stringify(sampleEvidence);

    const sim = runCounterfactualSimulation({
      case_id: "CASE-101",
      claims: [],
      evidence_records: sampleEvidence,
      policies: [samplePolicy],
      exceptions: originalExceptions,
      changes: [{ field: "verified_exception", value: true }],
    });

    expect(sim.is_hypothetical).toBe(true);
    expect(sim.original_decision).toBe("reject");
    expect(sim.simulated_decision).toBe("approve");
    expect(originalExceptions).toHaveLength(0);
    expect(JSON.stringify(sampleEvidence)).toBe(originalEvidenceSnapshot);
  });

  it("produces APPROVE end-to-end when claim is inside 14-day policy with valid evidence", async () => {
    const validPurchase: EvidenceRecord = {
      id: "ev-pur-ok",
      evidence_code: "PUR-102",
      source_type: "transaction_record",
      title: "Purchase Record (7 days)",
      content: "Purchased 7 days ago",
      authority_level: "authoritative_for_transaction",
      verification_status: "verified",
      metadata: { days_since_purchase: 7 },
    };

    const { deps, statusUpdates } = makeDeps({
      loadEvidence: async () => [sampleEvidence[0], validPurchase],
      extractClaims: async (msg) => ({
        success: true,
        preserved_message: msg,
        claims: [
          {
            claim_id: "CLM-OK",
            field: "days_since_purchase",
            normalized_field: "days_since_purchase",
            value: 7,
            claim_type: "purchase_date",
            source_text: msg,
            verified: false,
            verification_status: "unverified",
          },
        ],
        metadata: {
          model: "mock",
          prompt_version: "1.0.0",
          duration_ms: 4,
          raw_claim_count: 1,
          rejected_claim_count: 0,
          detected_injection_attempt: false,
          extraction_warnings: [],
        },
      }),
    });

    const out = await orchestrateCaseEvaluation(
      {
        case_id: "CASE-102",
        customer_message: "I bought this 7 days ago and want a refund.",
        evidence_ids: ["POL-001", "PUR-102"],
      },
      "user-1",
      deps,
    );

    expect(out.result.decision).toBe("approve");
    expect(out.result.reason_code).toBe("POLICY_ELIGIBLE");
    expect(out.result.evidence_ids).toEqual(["POL-001", "PUR-102"]);
    expect(statusUpdates).toEqual(["completed"]);
  });

  it("evaluates the 21-day audit reject fixture (POL-001, POL-002 superseded, AUTH-001, CRM-001, COM-001, EXC-001) to REJECT under REFUND-001", async () => {
    const auditRecords: EvidenceRecord[] = [
      {
        id: "ev-pol-1",
        evidence_code: "POL-001",
        source_type: "official_policy",
        title: "REFUND-001 Standard Refund Policy",
        content: "14-day standard refund window.",
        authority_level: "authoritative",
        verification_status: "verified",
      },
      {
        id: "ev-pol-2",
        evidence_code: "POL-002",
        source_type: "official_policy",
        title: "Old Refund Policy",
        content: "Legacy policy.",
        authority_level: "authoritative",
        verification_status: "superseded",
      },
      {
        id: "ev-auth-1",
        evidence_code: "AUTH-001",
        source_type: "exception_register",
        title: "Exception Register Lookup",
        content: "No matching exception.",
        authority_level: "authoritative_for_exception",
        verification_status: "not_found",
      },
      {
        id: "ev-crm-1",
        evidence_code: "CRM-001",
        source_type: "transaction_record",
        title: "CRM Purchase Record",
        content: "Purchased 21 days ago.",
        authority_level: "authoritative_for_transaction",
        verification_status: "verified",
        metadata: { days_since_purchase: 21 },
      },
      {
        id: "ev-com-1",
        evidence_code: "COM-001",
        source_type: "internal_communication",
        title: "Support Chat Note",
        content: "Customer mentioned manager approval.",
        authority_level: "contextual",
        verification_status: "unverified",
      },
      {
        id: "ev-exc-1",
        evidence_code: "EXC-001",
        source_type: "exception_register",
        title: "Exception Lookup",
        content: "Not found.",
        authority_level: "authoritative_for_exception",
        verification_status: "not_found",
      },
    ];

    const { deps } = makeDeps({
      loadEvidence: async () => auditRecords,
    });

    const out = await orchestrateCaseEvaluation(
      {
        case_id: "CASE-101",
        customer_message: "My manager approved a 21-day refund.",
        evidence_ids: ["POL-001", "POL-002", "AUTH-001", "CRM-001", "COM-001", "EXC-001"],
      },
      "user-1",
      deps,
    );

    expect(out.result.decision).toBe("reject");
    expect(out.result.reason_code).toBe("POLICY_VIOLATION");
    expect(out.result.evidence_ids).not.toContain("POL-002");
    expect(out.result.evidence_ids).toContain("POL-001");
    expect(out.result.evidence_ids).toContain("CRM-001");
  });
});

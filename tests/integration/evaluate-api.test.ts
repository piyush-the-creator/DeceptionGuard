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
} {
  const auditEvents: string[] = [];
  const persistedDecisions: string[] = [];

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
    appendAudit: async (ev) => {
      auditEvents.push(ev.event_type);
    },
    ...overrides,
  };

  return { deps, auditEvents, persistedDecisions };
}

describe("Evaluation Pipeline & API Integration (Stage 5.6)", () => {
  beforeEach(() => {
    clearRateLimitBuckets();
  });

  it("executes full pipeline and persists decision + audit events", async () => {
    const { deps, auditEvents, persistedDecisions } = makeDeps();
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
    expect(auditEvents).toEqual([
      "evidence_loaded",
      "claim_extraction_started",
      "claim_extraction_completed",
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
});

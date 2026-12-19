import { EvaluationInputSchema } from "@/lib/validation/common.schema";
import { AppError } from "@/lib/errors/app-error";
import {
  extractClaimsFromMessage,
  type ClaimExtractionResult,
} from "@/modules/ai/claim-extractor";
import {
  evaluateDecision,
  type DecisionEngineOutput,
} from "@/modules/decision/decision-engine";
import type {
  AuditEventType,
  CaseRecord,
  CaseStatus,
  DecisionResult,
  EvidenceRecord,
  ExceptionRecord,
  PolicyDefinition,
} from "@/types";

export interface EvaluationDependencies {
  loadCase: (caseIdOrRef: string) => Promise<CaseRecord | null>;
  loadEvidence: (evidenceCodesOrIds: string[]) => Promise<EvidenceRecord[]>;
  loadActivePolicies: () => Promise<PolicyDefinition[]>;
  loadExceptions: (caseUuid: string) => Promise<ExceptionRecord[]>;
  extractClaims: (message: string) => Promise<ClaimExtractionResult>;
  persistDecision: (payload: {
    caseUuid: string;
    result: DecisionResult;
    policyId: string | null;
    evidenceRecordIds: string[];
    inputSnapshot: Record<string, unknown>;
  }) => Promise<{ id: string }>;
  updateCaseStatus?: (caseUuid: string, status: CaseStatus) => Promise<void>;
  appendAudit: (event: {
    case_id: string;
    decision_id?: string | null;
    event_type: AuditEventType;
    event_description: string;
    actor_id?: string | null;
    metadata?: Record<string, unknown>;
  }) => Promise<void>;
}

export interface OrchestratedEvaluationResponse {
  result: DecisionResult;
  decision_id: string;
  extraction: ClaimExtractionResult;
  engine_output: DecisionEngineOutput;
}

/**
 * Full end-to-end evaluation pipeline:
 * Validate Input -> Load Case/Evidence/Policies/Exceptions -> Extract Claims (AI)
 * -> Run Deterministic Decision Engine -> Persist Decision & Audit Trail -> Return Result.
 */
export async function orchestrateCaseEvaluation(
  rawInput: unknown,
  actorId: string,
  deps: EvaluationDependencies,
): Promise<OrchestratedEvaluationResponse> {
  const parsed = EvaluationInputSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new AppError(
      "VALIDATION_ERROR",
      parsed.error.issues[0]?.message ?? "Invalid evaluation request.",
      400,
    );
  }

  const input = parsed.data;

  // 1. Load Case
  const caseRecord = await deps.loadCase(input.case_id);
  if (!caseRecord) {
    throw new AppError("RESOURCE_NOT_FOUND", `Case "${input.case_id}" was not found.`, 404);
  }

  // 2. Load Evidence, Policies, and Exceptions
  const [evidenceRecords, policies, exceptions] = await Promise.all([
    deps.loadEvidence(input.evidence_ids),
    deps.loadActivePolicies(),
    deps.loadExceptions(caseRecord.id),
  ]);

  await deps.appendAudit({
    case_id: caseRecord.id,
    event_type: "evidence_loaded",
    event_description: `Loaded ${evidenceRecords.length} evidence record(s) for evaluation.`,
    actor_id: actorId,
    metadata: { requested_evidence_ids: input.evidence_ids },
  });

  // 3. AI Claim Extraction (failures are controlled and never fabricate claims)
  await deps.appendAudit({
    case_id: caseRecord.id,
    event_type: "claim_extraction_started",
    event_description: "Started structured claim extraction from customer message.",
    actor_id: actorId,
  });

  const extraction = await deps.extractClaims(input.customer_message);

  if (extraction.success) {
    await deps.appendAudit({
      case_id: caseRecord.id,
      event_type: "claim_extraction_completed",
      event_description: `Extracted ${extraction.claims.length} claim(s).`,
      actor_id: actorId,
      metadata: {
        model: extraction.metadata.model,
        detected_injection_attempt: extraction.metadata.detected_injection_attempt,
      },
    });
  } else {
    await deps.appendAudit({
      case_id: caseRecord.id,
      event_type: "claim_extraction_failed",
      event_description: `Claim extraction failed safely: ${extraction.error_code}`,
      actor_id: actorId,
      metadata: { error_code: extraction.error_code },
    });
  }

  // 4. Deterministic Decision Engine
  const engineOutput = evaluateDecision({
    case_id: caseRecord.case_reference,
    claims: extraction.success ? extraction.claims : [],
    evidence_records: evidenceRecords,
    policies,
    exceptions,
  });

  await deps.appendAudit({
    case_id: caseRecord.id,
    event_type: "policy_evaluated",
    event_description: engineOutput.policy_evaluation
      ? `Policy v${engineOutput.policy_evaluation.policy_version} evaluated: ${engineOutput.policy_evaluation.result}.`
      : "Policy resolution checked.",
    actor_id: actorId,
  });

  await deps.appendAudit({
    case_id: caseRecord.id,
    event_type: "exception_checked",
    event_description: `Exception check status: ${engineOutput.exception_validation.status}.`,
    actor_id: actorId,
  });

  // Map selected evidence codes back to UUIDs for decision_evidence FK persistence
  const selectedUuidSet = new Set(
    evidenceRecords
      .filter((e) => engineOutput.result.evidence_ids.includes(e.evidence_code))
      .map((e) => e.id),
  );

  // 5. Persist Decision, Update Case Status, & Record Audit Event
  const persisted = await deps.persistDecision({
    caseUuid: caseRecord.id,
    result: engineOutput.result,
    policyId: engineOutput.policy_evaluation?.policy_id ?? null,
    evidenceRecordIds: Array.from(selectedUuidSet),
    inputSnapshot: {
      case_reference: caseRecord.case_reference,
      evidence_ids: input.evidence_ids,
      extraction_success: extraction.success,
      claim_count: extraction.claims.length,
    },
  });

  const nextStatus: CaseStatus =
    engineOutput.result.decision === "approve" || engineOutput.result.decision === "reject"
      ? "completed"
      : "needs_review";

  if (deps.updateCaseStatus) {
    await deps.updateCaseStatus(caseRecord.id, nextStatus);
  }

  await deps.appendAudit({
    case_id: caseRecord.id,
    decision_id: persisted.id,
    event_type: "decision_generated",
    event_description: `Decision generated: ${engineOutput.result.decision} (${engineOutput.result.reason_code}).`,
    actor_id: actorId,
    metadata: {
      outcome: engineOutput.result.decision,
      reason_code: engineOutput.result.reason_code,
      policy_version: engineOutput.result.policy_version,
      evidence_ids: engineOutput.result.evidence_ids,
    },
  });

  return {
    result: engineOutput.result,
    decision_id: persisted.id,
    extraction,
    engine_output: engineOutput,
  };
}

export async function createDefaultEvaluationDependencies(): Promise<EvaluationDependencies> {
  const { getCaseByIdOrRef, updateCaseStatusSystem } = await import(
    "@/repositories/case.repository"
  );
  const { getEvidenceByCodesOrIds } = await import("@/repositories/evidence.repository");
  const { listPolicies } = await import("@/repositories/policy.repository");
  const { listExceptions } = await import("@/repositories/exception.repository");
  const { persistDecision } = await import("@/repositories/decision.repository");
  const { appendAuditEvent } = await import("@/repositories/audit.repository");

  return {
    loadCase: getCaseByIdOrRef,
    loadEvidence: getEvidenceByCodesOrIds,
    loadActivePolicies: () => listPolicies("active"),
    loadExceptions: listExceptions,
    extractClaims: (message: string) => extractClaimsFromMessage(message),
    persistDecision,
    updateCaseStatus: updateCaseStatusSystem,
    appendAudit: appendAuditEvent,
  };
}

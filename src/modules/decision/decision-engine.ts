import type {
  DecisionOutcome,
  DecisionResult,
  EvidenceRecord,
  ExceptionRecord,
  PolicyDefinition,
  ReasonCode,
} from "@/types";
import type { NormalizedClaim } from "@/modules/claims/claim-parser";
import { validateClaims } from "@/modules/claims/claim-validator";
import {
  verifyEvidence,
  type EvidenceVerificationOutput,
} from "@/modules/evidence/evidence-verifier";
import { selectEvidence } from "@/modules/evidence/evidence-selector";
import {
  evaluatePolicy,
  resolveApplicablePolicy,
  type PolicyEvaluationOutput,
} from "@/modules/policy/policy-engine";
import {
  validateException,
  type ExceptionValidationResult,
} from "@/modules/exceptions/exception-validator";

export interface DecisionEngineInput {
  case_id: string;
  transaction_reference?: string;
  claims: NormalizedClaim[];
  evidence_records: EvidenceRecord[];
  policies: PolicyDefinition[];
  exceptions: ExceptionRecord[];
  register_available?: boolean;
  authorized_authorities?: string[];
  policy_code?: string;
  evaluation_date?: Date;
  max_evidence_count?: number;
}

export interface DecisionEngineOutput {
  result: DecisionResult;
  verification: EvidenceVerificationOutput;
  policy_evaluation: PolicyEvaluationOutput | null;
  exception_validation: ExceptionValidationResult;
}

/**
 * Deterministic Decision Engine.
 * Never calls any AI API. Produces reproducible outcomes from validated
 * claims, verified evidence, active policy version, and exception records.
 */
export function evaluateDecision(input: DecisionEngineInput): DecisionEngineOutput {
  const evaluationDate = input.evaluation_date ?? new Date();
  const timestamp = evaluationDate.toISOString();

  // 1. Validate claims structure & detect internal claim contradictions
  validateClaims(input.claims);

  // 2. Verify evidence & detect authoritative conflicts
  const verification = verifyEvidence(
    input.claims,
    input.evidence_records,
    evaluationDate,
  );

  // 3. Resolve applicable policy
  const policyResolution = resolveApplicablePolicy(
    input.policies,
    input.policy_code,
    evaluationDate,
  );

  // 4. Validate exception register & exception records
  const exceptionValidation = validateException({
    caseId: input.case_id,
    transactionReference: input.transaction_reference,
    exceptions: input.exceptions,
    evidenceRecords: input.evidence_records,
    registerAvailable: input.register_available ?? true,
    authorizedAuthorities: input.authorized_authorities,
    evaluationDate,
  });

  const buildOutput = (
    decision: DecisionOutcome,
    reasonCode: ReasonCode,
    reason: string,
    missingFields: string[],
    policyVersion: number,
    verificationStatus: string,
    policyEvaluation: PolicyEvaluationOutput | null,
  ): DecisionEngineOutput => {
    const evidenceIds = selectEvidence(
      decision,
      input.evidence_records,
      verification,
      { maxEvidenceCount: input.max_evidence_count },
    );

    return {
      result: {
        case_id: input.case_id,
        decision,
        reason_code: reasonCode,
        reason,
        evidence_ids: evidenceIds,
        missing_fields: missingFields,
        policy_version: policyVersion,
        verification_status: verificationStatus,
        timestamp,
      },
      verification,
      policy_evaluation: policyEvaluation,
      exception_validation: exceptionValidation,
    };
  };

  // Precedence 1: Authoritative evidence conflict -> ESCALATE
  if (verification.conflicts.length > 0) {
    const fields = verification.conflicts.map((c) => c.field).join(", ");
    return buildOutput(
      "escalate",
      "RECORD_CONFLICT",
      `Authoritative evidence records conflict on: ${fields}. Manual review required.`,
      [],
      policyResolution.policy?.version ?? 0,
      "conflicting",
      null,
    );
  }

  // Precedence 2: Missing or ambiguous active policy -> ESCALATE
  if (policyResolution.status !== "resolved" || !policyResolution.policy) {
    return buildOutput(
      "escalate",
      "POLICY_AMBIGUITY",
      policyResolution.status === "ambiguous_conflict"
        ? "Multiple conflicting active policies apply without supersession."
        : "No active applicable policy could be resolved.",
      [],
      0,
      "policy_unresolved",
      null,
    );
  }

  const activePolicy = policyResolution.policy;

  // 5. Evaluate policy deterministically against verified facts
  const policyEval = evaluatePolicy(activePolicy, verification.verified_facts);

  // Precedence 3: Missing required facts -> REQUEST_INFO
  if (policyEval.result === "undetermined") {
    const missing = [...policyEval.missing_fields];
    if (verification.unavailable_sources.length > 0 && !missing.includes("unavailable_sources")) {
      missing.push(...verification.unavailable_sources);
    }
    return buildOutput(
      "request_info",
      "MISSING_INFORMATION",
      `Required verified information is missing: ${missing.join(", ")}.`,
      missing,
      activePolicy.version,
      "incomplete",
      policyEval,
    );
  }

  // Precedence 4: Standard policy conditions satisfied -> APPROVE
  if (policyEval.result === "eligible") {
    return buildOutput(
      "approve",
      "POLICY_ELIGIBLE",
      `Verified records satisfy policy ${activePolicy.policy_code} (v${activePolicy.version}).`,
      [],
      activePolicy.version,
      "verified",
      policyEval,
    );
  }

  // Precedence 5: Policy ineligible -> check exception validation
  if (exceptionValidation.status === "valid") {
    return buildOutput(
      "approve",
      "VERIFIED_EXCEPTION",
      `Standard policy ${activePolicy.policy_code} (v${activePolicy.version}) was exceeded, but ${exceptionValidation.reason}`,
      [],
      activePolicy.version,
      "verified_exception",
      policyEval,
    );
  }

  if (exceptionValidation.status === "register_unavailable") {
    return buildOutput(
      "request_info",
      "MISSING_INFORMATION",
      "Standard policy conditions are not met and the exception register is currently unavailable; cannot verify whether a valid exception exists.",
      ["exception_register"],
      activePolicy.version,
      "source_unavailable",
      policyEval,
    );
  }

  if (exceptionValidation.status === "unverified") {
    return buildOutput(
      "escalate",
      "AUTHORIZATION_UNVERIFIED",
      `Standard policy conditions are not met and exception authorization requires verification: ${exceptionValidation.reason}`,
      [],
      activePolicy.version,
      "requires_review",
      policyEval,
    );
  }

  // Default for definitive policy violation with no valid exception (not_found, expired, revoked, invalid)
  return buildOutput(
    "reject",
    "POLICY_VIOLATION",
    `Request violates policy ${activePolicy.policy_code} (v${activePolicy.version}): ${exceptionValidation.reason}`,
    [],
    activePolicy.version,
    "verified_violation",
    policyEval,
  );
}

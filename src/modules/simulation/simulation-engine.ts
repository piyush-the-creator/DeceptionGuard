import { evaluateDecision } from "@/modules/decision/decision-engine";
import type { NormalizedClaim } from "@/modules/claims/claim-parser";
import type {
  DecisionOutcome,
  EvidenceRecord,
  ExceptionRecord,
  PolicyDefinition,
  ReasonCode,
} from "@/types";

export interface SimulationChange {
  field: "verified_exception" | "days_since_purchase" | "register_available";
  value: boolean | number;
}

export interface SimulationInput {
  case_id: string;
  claims: NormalizedClaim[];
  evidence_records: EvidenceRecord[];
  policies: PolicyDefinition[];
  exceptions: ExceptionRecord[];
  changes: SimulationChange[];
  evaluation_date?: Date;
}

export interface SimulationOutput {
  is_hypothetical: true;
  original_decision: DecisionOutcome;
  original_reason_code: ReasonCode;
  simulated_decision: DecisionOutcome;
  simulated_reason_code: ReasonCode;
  changed_fields: string[];
  explanation: string;
}

/**
 * Runs a counterfactual simulation on an isolated in-memory clone of the case.
 * Never mutates original case, evidence, policy, or decision records.
 */
export function runCounterfactualSimulation(input: SimulationInput): SimulationOutput {
  const evalDate = input.evaluation_date ?? new Date();

  // 1. Evaluate original baseline
  const baseline = evaluateDecision({
    case_id: input.case_id,
    claims: input.claims,
    evidence_records: input.evidence_records,
    policies: input.policies,
    exceptions: input.exceptions,
    register_available: true,
    evaluation_date: evalDate,
  });

  // 2. Clone evidence & exceptions for isolated simulation
  const clonedEvidence: EvidenceRecord[] = input.evidence_records.map((e) => ({
    ...e,
    metadata: e.metadata ? { ...e.metadata } : undefined,
  }));
  const clonedExceptions: ExceptionRecord[] = input.exceptions.map((ex) => ({ ...ex }));
  let registerAvailable = true;
  const changedFields: string[] = [];

  for (const change of input.changes) {
    changedFields.push(change.field);

    if (change.field === "register_available" && typeof change.value === "boolean") {
      registerAvailable = change.value;
    }

    if (change.field === "days_since_purchase" && typeof change.value === "number") {
      const idx = clonedEvidence.findIndex((e) => e.source_type === "transaction_record");
      if (idx >= 0) {
        clonedEvidence[idx].metadata = {
          ...(clonedEvidence[idx].metadata ?? {}),
          days_since_purchase: change.value,
        };
      } else {
        clonedEvidence.push({
          id: "sim-pur-1",
          evidence_code: "SIM-PUR-001",
          source_type: "transaction_record",
          title: "Simulated Purchase Record",
          content: `Simulated purchase ${change.value} days ago`,
          authority_level: "authoritative_for_transaction",
          verification_status: "verified",
          metadata: { days_since_purchase: change.value },
        });
      }
    }

    if (change.field === "verified_exception" && typeof change.value === "boolean") {
      if (change.value) {
        const simEvId = "sim-exc-ev-1";
        clonedEvidence.push({
          id: simEvId,
          evidence_code: "SIM-EXC-001",
          source_type: "management_approval",
          title: "Simulated Verified Exception",
          content: "Hypothetical manager approval",
          authority_level: "authoritative_for_exception",
          verification_status: "verified",
        });
        clonedExceptions.unshift({
          id: "sim-exc-1",
          exception_code: "SIM-EXC-001",
          case_id: input.case_id,
          approved_by: "Simulated Regional Manager",
          approval_authority: "regional_manager",
          status: "approved",
          effective_from: new Date(evalDate.getTime() - 86_400_000).toISOString(),
          effective_until: new Date(evalDate.getTime() + 86_400_000 * 30).toISOString(),
          supporting_evidence_id: simEvId,
        });
      } else {
        clonedExceptions.length = 0;
      }
    }
  }

  // 3. Evaluate simulated snapshot using the exact same deterministic Decision Engine
  const simulated = evaluateDecision({
    case_id: input.case_id,
    claims: input.claims,
    evidence_records: clonedEvidence,
    policies: input.policies,
    exceptions: clonedExceptions,
    register_available: registerAvailable,
    evaluation_date: evalDate,
  });

  const outcomeChanged = baseline.result.decision !== simulated.result.decision;
  const explanation = outcomeChanged
    ? `Hypothetical change to [${changedFields.join(", ")}] shifted the decision from "${baseline.result.decision}" (${baseline.result.reason_code}) to "${simulated.result.decision}" (${simulated.result.reason_code}).`
    : `Hypothetical change to [${changedFields.join(", ")}] kept the decision at "${simulated.result.decision}" (${simulated.result.reason_code}).`;

  return {
    is_hypothetical: true,
    original_decision: baseline.result.decision,
    original_reason_code: baseline.result.reason_code,
    simulated_decision: simulated.result.decision,
    simulated_reason_code: simulated.result.reason_code,
    changed_fields: changedFields,
    explanation,
  };
}

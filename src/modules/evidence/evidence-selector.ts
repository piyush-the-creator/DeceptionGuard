import type { DecisionOutcome, EvidenceRecord } from "@/types";
import type { EvidenceVerificationOutput } from "./evidence-verifier";

export interface EvidenceSelectionOptions {
  maxEvidenceCount?: number;
}

/**
 * Selects the smallest sufficient, deduplicated set of valid evidence_codes
 * supporting the final decision.
 */
export function selectEvidence(
  outcome: DecisionOutcome,
  records: EvidenceRecord[],
  verification: EvidenceVerificationOutput,
  options: EvidenceSelectionOptions = {},
): string[] {
  const validCodes = new Set(
    verification.evaluated_evidence
      .filter((e) => e.effective_status !== "invalid" && e.effective_status !== "superseded")
      .map((e) => e.record.evidence_code),
  );

  const selected: string[] = [];
  const add = (code: string) => {
    if (!validCodes.has(code)) return;
    if (!selected.includes(code)) {
      selected.push(code);
    }
  };

  // 1. Always include active verified official policy / policy correction
  for (const item of verification.evaluated_evidence) {
    if (
      item.effective_status === "verified" &&
      (item.record.source_type === "official_policy" ||
        item.record.source_type === "policy_correction")
    ) {
      add(item.record.evidence_code);
    }
  }

  // 2. Include decisive transaction records
  for (const item of verification.evaluated_evidence) {
    if (
      item.effective_status === "verified" &&
      item.record.source_type === "transaction_record"
    ) {
      add(item.record.evidence_code);
    }
  }

  // 3. Include conflict records when escalating
  if (outcome === "escalate") {
    for (const conflict of verification.conflicts) {
      for (const id of conflict.record_ids) {
        add(id);
      }
    }
  }

  // 4. Include exception / approval / not_found / unavailable records relevant to outcome
  for (const item of verification.evaluated_evidence) {
    const st = item.record.source_type;
    if (
      st === "management_approval" ||
      st === "exception_register"
    ) {
      if (
        item.effective_status === "verified" ||
        item.effective_status === "not_found" ||
        item.effective_status === "source_unavailable" ||
        item.effective_status === "expired"
      ) {
        add(item.record.evidence_code);
      }
    }
  }

  // 5. Include any contradicting evidence cited by claim verification
  if (outcome === "reject" || outcome === "escalate") {
    for (const cr of verification.claim_results) {
      for (const id of cr.contradicting_evidence_ids) {
        add(id);
      }
    }
  }

  if (options.maxEvidenceCount && options.maxEvidenceCount > 0) {
    return selected.slice(0, options.maxEvidenceCount);
  }

  return selected;
}

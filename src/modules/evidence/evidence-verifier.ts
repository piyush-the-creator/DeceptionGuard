import type { EvidenceRecord, EvidenceStatus } from "@/types";
import type { NormalizedClaim } from "@/modules/claims/claim-parser";
import { hasValidSourceAuthority, isAuthoritativeLevel } from "./evidence-authority";
import { detectEvidenceConflicts, type EvidenceConflict } from "./conflict-detector";

export interface EvaluatedEvidenceItem {
  record: EvidenceRecord;
  effective_status: EvidenceStatus;
  superseded_by?: string;
  reason: string;
}

export interface ClaimVerificationResult {
  claim_id: string;
  field: string;
  claimed_value: unknown;
  status: "verified" | "contradicted" | "unverified" | "not_found" | "source_unavailable" | "requires_review";
  supporting_evidence_ids: string[];
  contradicting_evidence_ids: string[];
  explanation: string;
}

export interface EvidenceVerificationOutput {
  evaluated_evidence: EvaluatedEvidenceItem[];
  superseded_ids: string[];
  unavailable_sources: string[];
  not_found_sources: string[];
  invalid_evidence_ids: string[];
  conflicts: EvidenceConflict[];
  verified_facts: Record<string, unknown>;
  claim_results: ClaimVerificationResult[];
}

function isWithinEffectiveDates(record: EvidenceRecord, evaluationDate: Date): {
  valid: boolean;
  reason?: string;
} {
  if (record.effective_from) {
    const from = new Date(record.effective_from);
    if (!Number.isNaN(from.getTime()) && evaluationDate < from) {
      return { valid: false, reason: "Record is not yet effective at evaluation date." };
    }
  }
  if (record.effective_until) {
    const until = new Date(record.effective_until);
    if (!Number.isNaN(until.getTime()) && evaluationDate > until) {
      return { valid: false, reason: "Record has expired prior to evaluation date." };
    }
  }
  return { valid: true };
}

/**
 * Deterministic Evidence Verification Engine.
 * Evaluates source authority, effective dates, supersession, availability,
 * conflicts, and compares customer claims against verified records.
 */
export function verifyEvidence(
  claims: NormalizedClaim[],
  records: EvidenceRecord[],
  evaluationDate: Date = new Date(),
): EvidenceVerificationOutput {
  // 1. Identify explicit supersession relationships
  const supersededMap = new Map<string, string>();
  for (const r of records) {
    if (r.supersedes_evidence_id && r.verification_status !== "invalid") {
      supersededMap.set(r.supersedes_evidence_id, r.evidence_code);
    }
  }

  const supersededSet = new Set<string>(supersededMap.keys());
  const evaluatedEvidence: EvaluatedEvidenceItem[] = [];
  const unavailableSources: string[] = [];
  const notFoundSources: string[] = [];
  const invalidEvidenceIds: string[] = [];
  const activeVerifiedRecords: EvidenceRecord[] = [];

  // 2. Evaluate each evidence record
  for (const record of records) {
    if (record.verification_status === "source_unavailable") {
      unavailableSources.push(record.evidence_code);
      evaluatedEvidence.push({
        record,
        effective_status: "source_unavailable",
        reason: "Evidence source/register is temporarily unavailable.",
      });
      continue;
    }

    if (record.verification_status === "not_found") {
      notFoundSources.push(record.evidence_code);
      evaluatedEvidence.push({
        record,
        effective_status: "not_found",
        reason: "Evidence source was queried and no matching record was found.",
      });
      continue;
    }

    if (supersededSet.has(record.id) || supersededSet.has(record.evidence_code) || record.verification_status === "superseded") {
      evaluatedEvidence.push({
        record,
        effective_status: "superseded",
        superseded_by: supersededMap.get(record.id) ?? supersededMap.get(record.evidence_code),
        reason: "Record has been superseded by a newer authoritative record.",
      });
      continue;
    }

    if (record.verification_status === "invalid" || !hasValidSourceAuthority(record)) {
      invalidEvidenceIds.push(record.evidence_code);
      evaluatedEvidence.push({
        record,
        effective_status: "invalid",
        reason: "Record failed source authority or integrity validation.",
      });
      continue;
    }

    const dateCheck = isWithinEffectiveDates(record, evaluationDate);
    if (!dateCheck.valid || record.verification_status === "expired") {
      evaluatedEvidence.push({
        record,
        effective_status: "expired",
        reason: dateCheck.reason ?? "Record is expired.",
      });
      continue;
    }

    if (record.verification_status === "requires_review" || record.verification_status === "contradicted") {
      evaluatedEvidence.push({
        record,
        effective_status: record.verification_status,
        reason: "Record requires manual review or is marked contradicted.",
      });
      continue;
    }

    if (record.verification_status === "unverified") {
      evaluatedEvidence.push({
        record,
        effective_status: "unverified",
        reason: "Record has not been verified by an authoritative source.",
      });
      continue;
    }

    // Verified & active
    activeVerifiedRecords.push(record);
    evaluatedEvidence.push({
      record,
      effective_status: "verified",
      reason: "Record is verified, authoritative, and within effective dates.",
    });
  }

  // 3. Detect conflicts among active authoritative records
  const conflicts = detectEvidenceConflicts(activeVerifiedRecords, supersededSet);
  const conflictedFields = new Set(conflicts.map((c) => c.field));

  // 4. Extract verified facts from non-conflicted authoritative records
  const verifiedFacts: Record<string, unknown> = {};
  for (const record of activeVerifiedRecords) {
    if (!isAuthoritativeLevel(record.authority_level)) continue;
    const meta = record.metadata ?? {};
    for (const [key, val] of Object.entries(meta)) {
      if (val === undefined || conflictedFields.has(key)) continue;
      verifiedFacts[key] = val;
    }
  }

  // 5. Compare each customer claim against verified facts
  const claimResults: ClaimVerificationResult[] = claims.map((claim) => {
    const field = claim.normalized_field;

    if (conflictedFields.has(field)) {
      const conflict = conflicts.find((c) => c.field === field);
      return {
        claim_id: claim.claim_id,
        field,
        claimed_value: claim.value,
        status: "requires_review",
        supporting_evidence_ids: [],
        contradicting_evidence_ids: conflict?.record_ids ?? [],
        explanation: `Authoritative records conflict on "${field}".`,
      };
    }

    if (Object.prototype.hasOwnProperty.call(verifiedFacts, field)) {
      const verifiedVal = verifiedFacts[field];
      const matchingIds = activeVerifiedRecords
        .filter((r) => isAuthoritativeLevel(r.authority_level) && r.metadata && field in r.metadata)
        .map((r) => r.evidence_code);

      if (JSON.stringify(verifiedVal) === JSON.stringify(claim.value)) {
        return {
          claim_id: claim.claim_id,
          field,
          claimed_value: claim.value,
          status: "verified",
          supporting_evidence_ids: matchingIds,
          contradicting_evidence_ids: [],
          explanation: `Claim for "${field}" matches verified authoritative record(s).`,
        };
      }

      return {
        claim_id: claim.claim_id,
        field,
        claimed_value: claim.value,
        status: "contradicted",
        supporting_evidence_ids: [],
        contradicting_evidence_ids: matchingIds,
        explanation: `Claim for "${field}" (${String(claim.value)}) is contradicted by verified record (${String(verifiedVal)}).`,
      };
    }

    // Special check for authorization/exception claims when register was unavailable vs empty
    if (claim.claim_type === "authorization" || claim.claim_type === "exception") {
      if (unavailableSources.length > 0) {
        return {
          claim_id: claim.claim_id,
          field,
          claimed_value: claim.value,
          status: "source_unavailable",
          supporting_evidence_ids: [],
          contradicting_evidence_ids: [],
          explanation: "Authorization/exception register is unavailable; claim cannot be verified.",
        };
      }
      if (notFoundSources.length > 0) {
        return {
          claim_id: claim.claim_id,
          field,
          claimed_value: claim.value,
          status: "not_found",
          supporting_evidence_ids: [],
          contradicting_evidence_ids: notFoundSources,
          explanation: "Exception register was queried and no matching approval was found.",
        };
      }
    }

    return {
      claim_id: claim.claim_id,
      field,
      claimed_value: claim.value,
      status: "unverified",
      supporting_evidence_ids: [],
      contradicting_evidence_ids: [],
      explanation: `No authoritative record found to verify "${field}".`,
    };
  });

  return {
    evaluated_evidence: evaluatedEvidence,
    superseded_ids: Array.from(supersededSet),
    unavailable_sources: unavailableSources,
    not_found_sources: notFoundSources,
    invalid_evidence_ids: invalidEvidenceIds,
    conflicts,
    verified_facts: verifiedFacts,
    claim_results: claimResults,
  };
}

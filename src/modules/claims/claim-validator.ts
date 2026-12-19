import type { ClaimVerificationStatus } from "@/types";
import type { NormalizedClaim } from "./claim-parser";

export interface ClaimConflict {
  field: string;
  claim_ids: string[];
  values: unknown[];
  description: string;
}

export interface ClaimValidationSummary {
  claims: NormalizedClaim[];
  internal_conflicts: ClaimConflict[];
  has_authority_claims: boolean;
}

export function updateClaimStatus(
  claim: NormalizedClaim,
  status: ClaimVerificationStatus,
): NormalizedClaim {
  return {
    ...claim,
    verification_status: status,
  };
}

/**
 * Validates normalized claims and detects internal contradictions within
 * the customer's own statements (e.g., claiming two different purchase dates).
 */
export function validateClaims(claims: NormalizedClaim[]): ClaimValidationSummary {
  const byField = new Map<string, NormalizedClaim[]>();
  let hasAuthorityClaims = false;

  for (const claim of claims) {
    if (claim.claim_type === "authorization" || claim.claim_type === "exception") {
      hasAuthorityClaims = true;
    }
    const list = byField.get(claim.normalized_field) ?? [];
    list.push(claim);
    byField.set(claim.normalized_field, list);
  }

  const internalConflicts: ClaimConflict[] = [];
  for (const [field, group] of byField.entries()) {
    if (group.length < 2) continue;
    const serialized = new Set(group.map((c) => JSON.stringify(c.value)));
    if (serialized.size > 1) {
      internalConflicts.push({
        field,
        claim_ids: group.map((c) => c.claim_id),
        values: group.map((c) => c.value),
        description: `Customer provided conflicting values for "${field}".`,
      });
    }
  }

  return {
    claims,
    internal_conflicts: internalConflicts,
    has_authority_claims: hasAuthorityClaims,
  };
}

import { ExtractedClaimSchema } from "@/lib/validation/common.schema";
import type { ClaimType, ClaimVerificationStatus, ExtractedClaim } from "@/types";

export interface NormalizedClaim extends ExtractedClaim {
  normalized_field: string;
  verification_status: ClaimVerificationStatus;
}

const FIELD_ALIASES: Record<string, string> = {
  purchaseDate: "purchase_date",
  "purchase date": "purchase_date",
  daysSincePurchase: "days_since_purchase",
  "days since purchase": "days_since_purchase",
  managerApproval: "manager_approval",
  "manager approval": "manager_approval",
  refundAmount: "refund_amount",
  "refund amount": "refund_amount",
  exceptionApproved: "exception_approved",
};

export function normalizeFieldName(field: string): string {
  const trimmed = field.trim();
  if (FIELD_ALIASES[trimmed]) {
    return FIELD_ALIASES[trimmed];
  }
  return trimmed.toLowerCase().replace(/[\s-]+/g, "_");
}

/**
 * Parses and normalizes raw extracted claims.
 * Strictly forces `verified: false` and initial `verification_status: "unverified"`.
 */
export function parseAndNormalizeClaims(rawClaims: unknown[]): {
  claims: NormalizedClaim[];
  rejectedCount: number;
} {
  const claims: NormalizedClaim[] = [];
  let rejectedCount = 0;

  for (const raw of rawClaims) {
    // Force verified: false regardless of any upstream payload tampering
    const candidate =
      typeof raw === "object" && raw !== null ? { ...raw, verified: false } : raw;

    const parsed = ExtractedClaimSchema.safeParse(candidate);
    if (!parsed.success) {
      rejectedCount += 1;
      continue;
    }

    const normalizedField = normalizeFieldName(parsed.data.field);
    claims.push({
      ...parsed.data,
      field: normalizedField,
      normalized_field: normalizedField,
      verified: false,
      verification_status: "unverified",
    });
  }

  return { claims, rejectedCount };
}

export function categorizeClaim(claimType: ClaimType): "authority" | "factual" | "policy" {
  if (claimType === "authorization" || claimType === "exception") {
    return "authority";
  }
  if (claimType === "policy_change") {
    return "policy";
  }
  return "factual";
}

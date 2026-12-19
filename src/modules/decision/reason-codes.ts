import type { ReasonCode } from "@/types";

export const REASON_CODE_DESCRIPTIONS: Record<ReasonCode, string> = {
  POLICY_ELIGIBLE: "Verified facts satisfy all applicable policy conditions.",
  POLICY_VIOLATION: "Verified facts violate the applicable policy and no valid exception applies.",
  VERIFIED_EXCEPTION: "Request exceeds standard policy limits, but a verified authorized exception applies.",
  MISSING_INFORMATION: "Required facts or authoritative registers are missing or unavailable.",
  EXCEPTION_UNVERIFIED: "An exception was claimed or pending, but could not be verified.",
  RECORD_CONFLICT: "Authoritative evidence records contain unresolved conflicting information.",
  POLICY_AMBIGUITY: "Applicable policy could not be unambiguously resolved.",
  AUTHORIZATION_UNVERIFIED: "Approval authority could not be verified and requires human review.",
  EVIDENCE_INVALID: "Supplied evidence failed authority or integrity validation.",
  SYSTEM_REVIEW_REQUIRED: "System flagged the case for mandatory human review.",
};

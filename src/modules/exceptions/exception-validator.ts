import type {
  EvidenceRecord,
  ExceptionRecord,
  ExceptionValidationStatus,
} from "@/types";

export interface ExceptionValidationInput {
  caseId: string;
  transactionReference?: string;
  exceptions: ExceptionRecord[];
  evidenceRecords: EvidenceRecord[];
  registerAvailable: boolean;
  authorizedAuthorities?: string[];
  evaluationDate?: Date;
}

export interface ExceptionValidationResult {
  status: ExceptionValidationStatus;
  exception: ExceptionRecord | null;
  reason: string;
}

const DEFAULT_AUTHORIZED_AUTHORITIES = [
  "regional_manager",
  "support_director",
  "vp_operations",
  "admin",
];

/**
 * Deterministically validates whether a registered, authorized, non-expired,
 * non-revoked exception exists. A customer statement alone never establishes
 * a valid exception.
 */
export function validateException(
  input: ExceptionValidationInput,
): ExceptionValidationResult {
  const evaluationDate = input.evaluationDate ?? new Date();
  const authorized = new Set(
    (input.authorizedAuthorities ?? DEFAULT_AUTHORIZED_AUTHORITIES).map((a) =>
      a.toLowerCase(),
    ),
  );

  // 1. Check register availability first — never collapse unavailable into not_found
  const hasUnavailableRegisterEvidence = input.evidenceRecords.some(
    (e) =>
      e.source_type === "exception_register" &&
      e.verification_status === "source_unavailable",
  );

  if (!input.registerAvailable || hasUnavailableRegisterEvidence) {
    return {
      status: "register_unavailable",
      exception: null,
      reason: "Exception register is temporarily unavailable; cannot confirm absence or presence.",
    };
  }

  // 2. Find matching exception for the case or transaction
  const matching = input.exceptions.filter(
    (ex) =>
      ex.case_id === input.caseId ||
      (input.transactionReference &&
        ex.transaction_reference === input.transactionReference),
  );

  if (matching.length === 0) {
    return {
      status: "not_found",
      exception: null,
      reason: "Exception register queried; no matching exception found.",
    };
  }

  // Evaluate the most relevant exception record
  const candidate = matching[0];

  // 3. Check revocation / rejection
  if (candidate.status === "revoked") {
    return {
      status: "revoked",
      exception: candidate,
      reason: `Exception ${candidate.exception_code} has been revoked.`,
    };
  }

  if (candidate.status === "rejected") {
    return {
      status: "invalid",
      exception: candidate,
      reason: `Exception ${candidate.exception_code} was rejected.`,
    };
  }

  // 4. Check expiration
  const from = new Date(candidate.effective_from);
  const until = new Date(candidate.effective_until);
  if (
    candidate.status === "expired" ||
    (!Number.isNaN(from.getTime()) && evaluationDate < from) ||
    (!Number.isNaN(until.getTime()) && evaluationDate > until)
  ) {
    return {
      status: "expired",
      exception: candidate,
      reason: `Exception ${candidate.exception_code} is expired or outside its validity window.`,
    };
  }

  // 5. Check pending / unverified status
  if (candidate.status === "pending" || candidate.status === "unverified") {
    return {
      status: "unverified",
      exception: candidate,
      reason: `Exception ${candidate.exception_code} is ${candidate.status} and requires verification.`,
    };
  }

  // 6. Validate approval authority
  if (!authorized.has(candidate.approval_authority.toLowerCase())) {
    return {
      status: "unverified",
      exception: candidate,
      reason: `Approving authority "${candidate.approval_authority}" is not authorized for this exception.`,
    };
  }

  // 7. Validate supporting evidence if referenced
  if (candidate.supporting_evidence_id) {
    const supporting = input.evidenceRecords.find(
      (e) =>
        e.id === candidate.supporting_evidence_id ||
        e.evidence_code === candidate.supporting_evidence_id,
    );
    if (!supporting || supporting.verification_status !== "verified") {
      return {
        status: "unverified",
        exception: candidate,
        reason: `Supporting evidence for exception ${candidate.exception_code} is not verified.`,
      };
    }
  }

  return {
    status: "valid",
    exception: candidate,
    reason: `Exception ${candidate.exception_code} is verified, authorized, and active.`,
  };
}

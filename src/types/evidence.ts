export type EvidenceSourceType =
  | "official_policy"
  | "policy_correction"
  | "transaction_record"
  | "exception_register"
  | "management_approval"
  | "internal_communication"
  | "customer_message"
  | "external_document";

export type EvidenceAuthorityLevel =
  | "authoritative"
  | "authoritative_for_transaction"
  | "authoritative_for_exception"
  | "contextual"
  | "unverified";

/**
 * Distinct verification statuses. `not_found` (searched, absent) and
 * `source_unavailable` (register/system unreachable) must never be collapsed.
 */
export type EvidenceStatus =
  | "verified"
  | "unverified"
  | "invalid"
  | "contradicted"
  | "not_found"
  | "source_unavailable"
  | "superseded"
  | "expired"
  | "requires_review";

export interface EvidenceRecord {
  id: string;
  evidence_code: string;
  case_id?: string | null;
  source_type: EvidenceSourceType;
  source_reference?: string | null;
  title: string;
  content: string;
  authority_level: EvidenceAuthorityLevel;
  verification_status: EvidenceStatus;
  effective_from?: string | null;
  effective_until?: string | null;
  supersedes_evidence_id?: string | null;
  metadata?: Record<string, unknown>;
  created_at?: string;
  updated_at?: string;
}

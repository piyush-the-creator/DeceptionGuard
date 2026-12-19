export type ExceptionStatus =
  | "pending"
  | "approved"
  | "rejected"
  | "expired"
  | "revoked"
  | "unverified";

export type ExceptionValidationStatus =
  | "valid"
  | "invalid"
  | "unverified"
  | "expired"
  | "revoked"
  | "not_found"
  | "register_unavailable";

export interface ExceptionRecord {
  id: string;
  exception_code: string;
  case_id?: string | null;
  transaction_reference?: string | null;
  approved_by: string;
  approval_authority: string;
  status: ExceptionStatus;
  effective_from: string;
  effective_until: string;
  supporting_evidence_id?: string | null;
  created_at?: string;
  updated_at?: string;
}

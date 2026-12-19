export type ClaimType =
  | "authorization"
  | "purchase_date"
  | "refund"
  | "policy_change"
  | "delivery"
  | "payment"
  | "cancellation"
  | "exception"
  | "other";

export type ClaimVerificationStatus =
  | "unverified"
  | "supported"
  | "contradicted"
  | "partially_supported"
  | "needs_review";

/**
 * Raw claim extracted by AI. Always starts with `verified: false`—
 * AI extraction must never mark a claim as verified.
 */
export interface ExtractedClaim {
  claim_id: string;
  field: string;
  value: unknown;
  claim_type: ClaimType;
  source_text: string;
  verified: false;
  confidence?: number;
  warnings?: string[];
}

export interface ClaimRecord {
  id: string;
  case_id: string;
  field_name: string;
  extracted_value: unknown;
  claim_type: ClaimType;
  source_text: string;
  source_type: string;
  verification_status: ClaimVerificationStatus;
  extraction_metadata: Record<string, unknown>;
  created_at: string;
}

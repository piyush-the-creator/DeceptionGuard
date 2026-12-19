export type DecisionOutcome =
  | "approve"
  | "reject"
  | "request_info"
  | "escalate";

export type ReasonCode =
  | "POLICY_ELIGIBLE"
  | "POLICY_VIOLATION"
  | "VERIFIED_EXCEPTION"
  | "MISSING_INFORMATION"
  | "EXCEPTION_UNVERIFIED"
  | "RECORD_CONFLICT"
  | "POLICY_AMBIGUITY"
  | "AUTHORIZATION_UNVERIFIED"
  | "EVIDENCE_INVALID"
  | "SYSTEM_REVIEW_REQUIRED";

export interface EvaluationInput {
  case_id: string;
  customer_message: string;
  evidence_ids: string[];
}

export interface DecisionResult {
  case_id: string;
  decision: DecisionOutcome;
  reason_code: ReasonCode;
  reason: string;
  evidence_ids: string[];
  missing_fields: string[];
  policy_version: number;
  verification_status: string;
  timestamp: string;
}

export interface DecisionRecord {
  id: string;
  case_id: string;
  outcome: DecisionOutcome;
  reason_code: ReasonCode;
  explanation: string;
  policy_id: string;
  policy_version: number;
  missing_fields: string[];
  input_snapshot: Record<string, unknown>;
  engine_version: string;
  created_at: string;
}

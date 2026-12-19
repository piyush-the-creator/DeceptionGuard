export type AuditEventType =
  | "case_created"
  | "claim_extraction_started"
  | "claim_extraction_completed"
  | "claim_extraction_failed"
  | "evidence_loaded"
  | "evidence_verified"
  | "claim_unverified"
  | "conflict_detected"
  | "policy_selected"
  | "policy_evaluated"
  | "exception_checked"
  | "decision_generated"
  | "simulation_executed"
  | "human_review_started"
  | "human_review_completed";

export interface AuditEvent {
  id: string;
  case_id: string;
  decision_id?: string | null;
  event_type: AuditEventType;
  event_description: string;
  actor_id?: string | null;
  metadata?: Record<string, unknown>;
  created_at: string;
}

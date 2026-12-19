export type UserRole = "admin" | "analyst" | "reviewer" | "viewer";

export type CaseStatus =
  | "new"
  | "processing"
  | "completed"
  | "needs_review"
  | "archived";

export interface CaseRecord {
  id: string;
  case_reference: string;
  customer_reference: string;
  category: string;
  customer_message: string;
  status: CaseStatus;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

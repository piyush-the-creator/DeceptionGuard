import { z } from "zod";

export const UserRoleSchema = z.enum(["admin", "analyst", "reviewer", "viewer"]);

export const CaseStatusSchema = z.enum([
  "new",
  "processing",
  "completed",
  "needs_review",
  "archived",
]);

export const ClaimTypeSchema = z.enum([
  "authorization",
  "purchase_date",
  "refund",
  "policy_change",
  "delivery",
  "payment",
  "cancellation",
  "exception",
  "other",
]);

export const ClaimVerificationStatusSchema = z.enum([
  "unverified",
  "supported",
  "contradicted",
  "partially_supported",
  "needs_review",
]);

export const ExtractedClaimSchema = z.object({
  claim_id: z.string().min(1),
  field: z.string().min(1),
  value: z.unknown(),
  claim_type: ClaimTypeSchema,
  source_text: z.string().min(1),
  verified: z.literal(false),
  confidence: z.number().min(0).max(1).optional(),
  warnings: z.array(z.string()).optional(),
});

export const EvidenceSourceTypeSchema = z.enum([
  "official_policy",
  "policy_correction",
  "transaction_record",
  "exception_register",
  "management_approval",
  "internal_communication",
  "customer_message",
  "external_document",
]);

export const EvidenceAuthorityLevelSchema = z.enum([
  "authoritative",
  "authoritative_for_transaction",
  "authoritative_for_exception",
  "contextual",
  "unverified",
]);

export const EvidenceStatusSchema = z.enum([
  "verified",
  "unverified",
  "invalid",
  "contradicted",
  "not_found",
  "source_unavailable",
  "superseded",
  "expired",
  "requires_review",
]);

export const PolicyOperatorSchema = z.enum([
  "equals",
  "not_equals",
  "greater_than",
  "greater_than_or_equal",
  "less_than",
  "less_than_or_equal",
  "in",
  "not_in",
  "exists",
  "not_exists",
  "before",
  "after",
  "between",
]);

export const PolicyRuleSchema = z.object({
  rule_id: z.string().min(1),
  field: z.string().min(1),
  operator: PolicyOperatorSchema,
  value: z.unknown(),
  result: z.enum(["eligible", "ineligible"]),
  description: z.string().optional(),
});

export const ExceptionStatusSchema = z.enum([
  "pending",
  "approved",
  "rejected",
  "expired",
  "revoked",
  "unverified",
]);

export const DecisionOutcomeSchema = z.enum([
  "approve",
  "reject",
  "request_info",
  "escalate",
]);

export const ReasonCodeSchema = z.enum([
  "POLICY_ELIGIBLE",
  "POLICY_VIOLATION",
  "VERIFIED_EXCEPTION",
  "MISSING_INFORMATION",
  "EXCEPTION_UNVERIFIED",
  "RECORD_CONFLICT",
  "POLICY_AMBIGUITY",
  "AUTHORIZATION_UNVERIFIED",
  "EVIDENCE_INVALID",
  "SYSTEM_REVIEW_REQUIRED",
]);

export const EvaluationInputSchema = z.object({
  case_id: z.string().trim().min(1, "case_id is required").max(100),
  customer_message: z
    .string()
    .trim()
    .min(1, "customer_message is required")
    .max(10000, "customer_message exceeds 10,000 characters"),
  evidence_ids: z
    .array(z.string().trim().min(1).max(100))
    .max(100, "evidence_ids cannot exceed 100 items"),
});

export const CreateCaseInputSchema = z.object({
  case_reference: z.string().trim().min(1).max(100).optional(),
  customer_reference: z.string().trim().min(1, "customer_reference is required").max(100),
  category: z.string().trim().min(1, "category is required").max(100),
  customer_message: z
    .string()
    .trim()
    .min(1, "customer_message is required")
    .max(10000),
});

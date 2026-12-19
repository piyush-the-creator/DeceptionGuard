export type PolicyStatus =
  | "draft"
  | "active"
  | "superseded"
  | "expired"
  | "archived";

export type PolicyOperator =
  | "equals"
  | "not_equals"
  | "greater_than"
  | "greater_than_or_equal"
  | "less_than"
  | "less_than_or_equal"
  | "in"
  | "not_in"
  | "exists"
  | "not_exists"
  | "before"
  | "after"
  | "between";

export interface PolicyRule {
  rule_id: string;
  field: string;
  operator: PolicyOperator;
  value: unknown;
  result: "eligible" | "ineligible";
  description?: string;
}

export interface PolicyDefinition {
  id: string;
  policy_code: string;
  name: string;
  version: number;
  description?: string | null;
  rules_json: PolicyRule[];
  authority_level: string;
  status: PolicyStatus;
  effective_from: string;
  effective_until?: string | null;
  supersedes_policy_id?: string | null;
}

export interface PolicyConditionResult {
  rule_id: string;
  passed: boolean;
  explanation: string;
}

export interface PolicyEvaluationResult {
  policy_id: string;
  policy_version: number;
  applicable: boolean;
  conditions: PolicyConditionResult[];
  result: "eligible" | "ineligible" | "undetermined";
}

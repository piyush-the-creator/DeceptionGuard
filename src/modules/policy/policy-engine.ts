import type {
  PolicyConditionResult,
  PolicyDefinition,
  PolicyEvaluationResult,
  PolicyRule,
} from "@/types";
import { validatePolicyDefinition } from "./policy-validator";

export interface PolicyResolutionResult {
  policy: PolicyDefinition | null;
  status: "resolved" | "not_found" | "ambiguous_conflict";
  superseded_policy_ids: string[];
  conflicting_policy_ids: string[];
}

export function resolveApplicablePolicy(
  policies: PolicyDefinition[],
  policyCode?: string,
  evaluationDate: Date = new Date(),
): PolicyResolutionResult {
  const supersededIds = new Set<string>();
  for (const p of policies) {
    if (p.supersedes_policy_id && p.status === "active") {
      supersededIds.add(p.supersedes_policy_id);
    }
  }

  const candidates = policies.filter((p) => {
    if (policyCode && p.policy_code !== policyCode) return false;
    if (p.status !== "active") return false;
    if (supersededIds.has(p.id)) return false;

    const from = new Date(p.effective_from);
    if (!Number.isNaN(from.getTime()) && evaluationDate < from) return false;

    if (p.effective_until) {
      const until = new Date(p.effective_until);
      if (!Number.isNaN(until.getTime()) && evaluationDate > until) return false;
    }

    return true;
  });

  if (candidates.length === 0) {
    return {
      policy: null,
      status: "not_found",
      superseded_policy_ids: Array.from(supersededIds),
      conflicting_policy_ids: [],
    };
  }

  if (candidates.length > 1) {
    // If multiple active versions of the same policyCode exist without supersession,
    // treat as an authoritative ambiguity requiring escalation.
    return {
      policy: null,
      status: "ambiguous_conflict",
      superseded_policy_ids: Array.from(supersededIds),
      conflicting_policy_ids: candidates.map((c) => c.id),
    };
  }

  return {
    policy: candidates[0],
    status: "resolved",
    superseded_policy_ids: Array.from(supersededIds),
    conflicting_policy_ids: [],
  };
}

function evaluateRule(
  rule: PolicyRule,
  facts: Record<string, unknown>,
): { passed: boolean; missing: boolean; explanation: string } {
  const hasField = Object.prototype.hasOwnProperty.call(facts, rule.field) && facts[rule.field] !== undefined && facts[rule.field] !== null;

  if (rule.operator === "exists") {
    return {
      passed: hasField,
      missing: false,
      explanation: hasField
        ? `Field "${rule.field}" exists.`
        : `Field "${rule.field}" does not exist.`,
    };
  }

  if (rule.operator === "not_exists") {
    return {
      passed: !hasField,
      missing: false,
      explanation: !hasField
        ? `Field "${rule.field}" is absent as required.`
        : `Field "${rule.field}" exists but should not.`,
    };
  }

  if (!hasField) {
    return {
      passed: false,
      missing: true,
      explanation: `Required verified fact "${rule.field}" is missing.`,
    };
  }

  const actual = facts[rule.field];
  const expected = rule.value;

  switch (rule.operator) {
    case "equals":
      return {
        passed: actual === expected,
        missing: false,
        explanation: `${rule.field} (${String(actual)}) === ${String(expected)}`,
      };
    case "not_equals":
      return {
        passed: actual !== expected,
        missing: false,
        explanation: `${rule.field} (${String(actual)}) !== ${String(expected)}`,
      };
    case "greater_than": {
      const a = Number(actual);
      const b = Number(expected);
      const valid = !Number.isNaN(a) && !Number.isNaN(b);
      return {
        passed: valid && a > b,
        missing: !valid,
        explanation: `${rule.field} (${String(actual)}) > ${String(expected)}`,
      };
    }
    case "greater_than_or_equal": {
      const a = Number(actual);
      const b = Number(expected);
      const valid = !Number.isNaN(a) && !Number.isNaN(b);
      return {
        passed: valid && a >= b,
        missing: !valid,
        explanation: `${rule.field} (${String(actual)}) >= ${String(expected)}`,
      };
    }
    case "less_than": {
      const a = Number(actual);
      const b = Number(expected);
      const valid = !Number.isNaN(a) && !Number.isNaN(b);
      return {
        passed: valid && a < b,
        missing: !valid,
        explanation: `${rule.field} (${String(actual)}) < ${String(expected)}`,
      };
    }
    case "less_than_or_equal": {
      const a = Number(actual);
      const b = Number(expected);
      const valid = !Number.isNaN(a) && !Number.isNaN(b);
      return {
        passed: valid && a <= b,
        missing: !valid,
        explanation: `${rule.field} (${String(actual)}) <= ${String(expected)}`,
      };
    }
    case "in": {
      const arr = Array.isArray(expected) ? expected : [];
      return {
        passed: arr.includes(actual),
        missing: false,
        explanation: `${rule.field} (${String(actual)}) in [${arr.join(", ")}]`,
      };
    }
    case "not_in": {
      const arr = Array.isArray(expected) ? expected : [];
      return {
        passed: !arr.includes(actual),
        missing: false,
        explanation: `${rule.field} (${String(actual)}) not in [${arr.join(", ")}]`,
      };
    }
    case "before": {
      const a = new Date(String(actual)).getTime();
      const b = new Date(String(expected)).getTime();
      const valid = !Number.isNaN(a) && !Number.isNaN(b);
      return {
        passed: valid && a < b,
        missing: !valid,
        explanation: `${rule.field} (${String(actual)}) before ${String(expected)}`,
      };
    }
    case "after": {
      const a = new Date(String(actual)).getTime();
      const b = new Date(String(expected)).getTime();
      const valid = !Number.isNaN(a) && !Number.isNaN(b);
      return {
        passed: valid && a > b,
        missing: !valid,
        explanation: `${rule.field} (${String(actual)}) after ${String(expected)}`,
      };
    }
    case "between": {
      const range = Array.isArray(expected) && expected.length === 2 ? expected : null;
      const a = Number(actual);
      if (!range || Number.isNaN(a)) {
        return { passed: false, missing: true, explanation: `Invalid range for ${rule.field}.` };
      }
      const low = Number(range[0]);
      const high = Number(range[1]);
      return {
        passed: a >= low && a <= high,
        missing: false,
        explanation: `${rule.field} (${String(actual)}) between ${low} and ${high}`,
      };
    }
  }
}

export interface PolicyEvaluationOutput extends PolicyEvaluationResult {
  missing_fields: string[];
}

/**
 * Deterministically evaluates verified facts against an active PolicyDefinition.
 */
export function evaluatePolicy(
  policy: PolicyDefinition,
  verifiedFacts: Record<string, unknown>,
): PolicyEvaluationOutput {
  const validation = validatePolicyDefinition(policy);
  if (!validation.valid) {
    return {
      policy_id: policy.id,
      policy_version: policy.version,
      applicable: false,
      conditions: [],
      result: "undetermined",
      missing_fields: [],
    };
  }

  const conditions: PolicyConditionResult[] = [];
  const missingFields: string[] = [];
  let hasFailure = false;

  for (const rule of policy.rules_json) {
    const evalResult = evaluateRule(rule, verifiedFacts);
    conditions.push({
      rule_id: rule.rule_id,
      passed: evalResult.passed,
      explanation: evalResult.explanation,
    });

    if (evalResult.missing) {
      if (!missingFields.includes(rule.field)) {
        missingFields.push(rule.field);
      }
    } else if (!evalResult.passed) {
      hasFailure = true;
    }
  }

  if (missingFields.length > 0 && !hasFailure) {
    return {
      policy_id: policy.id,
      policy_version: policy.version,
      applicable: true,
      conditions,
      result: "undetermined",
      missing_fields: missingFields,
    };
  }

  return {
    policy_id: policy.id,
    policy_version: policy.version,
    applicable: true,
    conditions,
    result: hasFailure ? "ineligible" : "eligible",
    missing_fields: missingFields,
  };
}

import { describe, it, expect } from "vitest";
import { evaluatePolicy, resolveApplicablePolicy } from "@/modules/policy/policy-engine";
import type { PolicyDefinition } from "@/types";

const basePolicy: PolicyDefinition = {
  id: "pol-v1",
  policy_code: "REFUND-001",
  name: "Standard Refund Policy",
  version: 1,
  rules_json: [
    {
      rule_id: "R-001",
      field: "days_since_purchase",
      operator: "less_than_or_equal",
      value: 14,
      result: "eligible",
    },
  ],
  authority_level: "authoritative",
  status: "active",
  effective_from: "2026-01-01T00:00:00Z",
};

describe("Policy Engine", () => {
  it("resolves active non-superseded policy and ignores superseded version", () => {
    const v2: PolicyDefinition = {
      ...basePolicy,
      id: "pol-v2",
      version: 2,
      supersedes_policy_id: "pol-v1",
    };

    const res = resolveApplicablePolicy([basePolicy, v2], "REFUND-001", new Date("2026-06-01T00:00:00Z"));
    expect(res.status).toBe("resolved");
    expect(res.policy?.id).toBe("pol-v2");
    expect(res.superseded_policy_ids).toContain("pol-v1");
  });

  it("detects ambiguous conflict when two active policies apply without supersession", () => {
    const competing: PolicyDefinition = {
      ...basePolicy,
      id: "pol-v1-alt",
      version: 2,
    };

    const res = resolveApplicablePolicy([basePolicy, competing], "REFUND-001", new Date("2026-06-01T00:00:00Z"));
    expect(res.status).toBe("ambiguous_conflict");
    expect(res.policy).toBeNull();
  });

  it("evaluates eligible, ineligible, and missing-fact cases deterministically", () => {
    expect(evaluatePolicy(basePolicy, { days_since_purchase: 10 }).result).toBe("eligible");
    expect(evaluatePolicy(basePolicy, { days_since_purchase: 21 }).result).toBe("ineligible");

    const missing = evaluatePolicy(basePolicy, {});
    expect(missing.result).toBe("undetermined");
    expect(missing.missing_fields).toEqual(["days_since_purchase"]);
  });
});

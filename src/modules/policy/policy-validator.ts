import { z } from "zod";
import { PolicyRuleSchema } from "@/lib/validation/common.schema";
import type { PolicyDefinition } from "@/types";

const PolicyDefinitionSchema = z.object({
  id: z.string().min(1),
  policy_code: z.string().min(1),
  name: z.string().min(1),
  version: z.number().int().positive(),
  rules_json: z.array(PolicyRuleSchema).min(1),
  status: z.enum(["draft", "active", "superseded", "expired", "archived"]),
  effective_from: z.string().min(1),
  effective_until: z.string().nullable().optional(),
  supersedes_policy_id: z.string().nullable().optional(),
});

export function validatePolicyDefinition(policy: PolicyDefinition): {
  valid: boolean;
  errors: string[];
} {
  const parsed = PolicyDefinitionSchema.safeParse(policy);
  if (!parsed.success) {
    return {
      valid: false,
      errors: parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`),
    };
  }

  if (policy.supersedes_policy_id && policy.supersedes_policy_id === policy.id) {
    return {
      valid: false,
      errors: ["Policy cannot supersede itself."],
    };
  }

  return { valid: true, errors: [] };
}

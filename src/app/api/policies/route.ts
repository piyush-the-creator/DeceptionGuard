import { NextResponse } from "next/server";
import { z } from "zod";
import { requirePermission } from "@/lib/auth/session";
import { toErrorResponse } from "@/lib/errors/app-error";
import { PolicyRuleSchema } from "@/lib/validation/common.schema";
import { createDraftPolicy, listPolicies } from "@/repositories/policy.repository";

const CreatePolicySchema = z.object({
  policy_code: z.string().trim().min(1).max(100),
  name: z.string().trim().min(1).max(200),
  version: z.number().int().positive(),
  description: z.string().max(1000).optional(),
  rules_json: z.array(PolicyRuleSchema).min(1),
  effective_from: z.string().datetime(),
  effective_until: z.string().datetime().nullable().optional(),
  supersedes_policy_id: z.string().uuid().nullable().optional(),
});

export async function GET() {
  try {
    await requirePermission("policies:read");
    const policies = await listPolicies();
    return NextResponse.json({ success: true, policies });
  } catch (err) {
    const res = toErrorResponse(err);
    return NextResponse.json(res.body, { status: res.status });
  }
}

export async function POST(request: Request) {
  try {
    const user = await requirePermission("policies:manage");
    const body = await request.json();
    const parsed = CreatePolicySchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          error: {
            code: "VALIDATION_ERROR",
            message: parsed.error.issues[0]?.message ?? "Invalid policy input.",
          },
        },
        { status: 400 },
      );
    }

    const created = await createDraftPolicy({
      ...parsed.data,
      created_by: user.id,
    });

    return NextResponse.json({ success: true, policy: created }, { status: 201 });
  } catch (err) {
    const res = toErrorResponse(err);
    return NextResponse.json(res.body, { status: res.status });
  }
}

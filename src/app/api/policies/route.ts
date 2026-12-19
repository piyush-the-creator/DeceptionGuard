import { NextResponse } from "next/server";
import { z } from "zod";
import { requirePermission } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { AppError, toErrorResponse } from "@/lib/errors/app-error";
import { PolicyRuleSchema } from "@/lib/validation/common.schema";
import { createDraftPolicy } from "@/repositories/policy.repository";
import { appendAuditEvent } from "@/repositories/audit.repository";

const PolicyStatusFilterSchema = z.enum(["draft", "active", "superseded", "expired", "archived"]);

const CreatePolicySchema = z.object({
  policy_code: z.string().trim().min(1, "Policy code is required").max(100),
  name: z.string().trim().min(1, "Policy name is required").max(200),
  version: z.number().int().positive(),
  description: z.string().max(1000).optional(),
  rules_json: z.array(PolicyRuleSchema).min(1),
  effective_from: z.string().datetime(),
  effective_until: z.string().datetime().nullable().optional(),
  supersedes_policy_id: z.string().uuid().nullable().optional(),
});

export async function GET(request: Request) {
  try {
    await requirePermission("policies:read");
    const { searchParams } = new URL(request.url);
    const rawStatus = searchParams.get("status");
    const search = searchParams.get("search")?.trim() || undefined;
    const limit = Math.min(Math.max(Number(searchParams.get("limit") ?? 50) || 50, 1), 200);
    const offset = Math.max(Number(searchParams.get("offset") ?? 0) || 0, 0);

    const statusParsed = rawStatus ? PolicyStatusFilterSchema.safeParse(rawStatus) : null;
    if (statusParsed && !statusParsed.success) {
      return NextResponse.json(
        { success: false, error: { code: "VALIDATION_ERROR", message: "Invalid policy status." } },
        { status: 400 },
      );
    }

    const supabase = await createSupabaseServerClient();
    let query = supabase
      .from("policies")
      .select("*", { count: "exact" })
      .order("policy_code", { ascending: true })
      .order("version", { ascending: false })
      .range(offset, offset + limit - 1);

    if (statusParsed?.success) query = query.eq("status", statusParsed.data);
    if (search) {
      query = query.or(`policy_code.ilike.%${search}%,name.ilike.%${search}%`);
    }

    const { data, count, error } = await query;
    if (error) {
      throw new AppError("DATABASE_ERROR", "Failed to load policies.", 500);
    }

    return NextResponse.json({
      success: true,
      policies: data ?? [],
      total: count ?? (data ?? []).length,
    });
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

    const supabase = await createSupabaseServerClient();
    const { data: duplicate } = await supabase
      .from("policies")
      .select("id")
      .eq("policy_code", parsed.data.policy_code)
      .eq("version", parsed.data.version)
      .maybeSingle();

    if (duplicate) {
      return NextResponse.json(
        {
          success: false,
          error: {
            code: "CONFLICT_ERROR",
            message: `Policy ${parsed.data.policy_code} v${parsed.data.version} already exists.`,
          },
        },
        { status: 409 },
      );
    }

    const created = await createDraftPolicy({
      ...parsed.data,
      created_by: user.id,
    });

    await appendAuditEvent({
      event_type: "policy_created",
      event_description: `Policy ${created.policy_code} v${created.version} created as draft by ${user.email}.`,
      actor_id: user.id,
      metadata: { policy_id: created.id, policy_code: created.policy_code, version: created.version },
    });

    return NextResponse.json({ success: true, policy: created }, { status: 201 });
  } catch (err) {
    const res = toErrorResponse(err);
    return NextResponse.json(res.body, { status: res.status });
  }
}

import { NextResponse } from "next/server";
import { z } from "zod";
import { requirePermission } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { AppError, toErrorResponse } from "@/lib/errors/app-error";
import { appendAuditEvent } from "@/repositories/audit.repository";

const UpdatePolicySchema = z.object({
  name: z.string().trim().min(1).max(200).optional(),
  description: z.string().max(1000).optional(),
  status: z.enum(["draft", "archived", "superseded"]).optional(),
});

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    await requirePermission("policies:read");
    const { id } = await context.params;
    const supabase = await createSupabaseServerClient();

    const { data: policy, error } = await supabase
      .from("policies")
      .select("*")
      .eq("id", id)
      .maybeSingle();

    if (error) {
      throw new AppError("DATABASE_ERROR", "Failed to load policy.", 500);
    }
    if (!policy) {
      throw new AppError("RESOURCE_NOT_FOUND", "Policy not found.", 404);
    }

    const [{ data: versions }, { data: decisions }] = await Promise.all([
      supabase
        .from("policies")
        .select("id, policy_code, version, status, effective_from, created_at")
        .eq("policy_code", policy.policy_code)
        .order("version", { ascending: false }),
      supabase
        .from("decisions")
        .select("id, case_id, outcome, reason_code, created_at")
        .eq("policy_id", policy.id)
        .order("created_at", { ascending: false })
        .limit(20),
    ]);

    return NextResponse.json({
      success: true,
      policy,
      version_history: versions ?? [],
      referencing_decisions: decisions ?? [],
    });
  } catch (err) {
    const res = toErrorResponse(err);
    return NextResponse.json(res.body, { status: res.status });
  }
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const user = await requirePermission("policies:manage");
    const { id } = await context.params;
    const body = await request.json();
    const parsed = UpdatePolicySchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          error: {
            code: "VALIDATION_ERROR",
            message: parsed.error.issues[0]?.message ?? "Invalid policy update.",
          },
        },
        { status: 400 },
      );
    }

    const supabase = await createSupabaseServerClient();
    const { data: before } = await supabase
      .from("policies")
      .select("*")
      .eq("id", id)
      .maybeSingle();

    if (!before) {
      throw new AppError("RESOURCE_NOT_FOUND", "Policy not found.", 404);
    }

    const { data: updated, error } = await supabase
      .from("policies")
      .update(parsed.data)
      .eq("id", id)
      .select("*")
      .single();

    if (error || !updated) {
      throw new AppError("DATABASE_ERROR", "Failed to update policy.", 500);
    }

    await appendAuditEvent({
      event_type: "policy_updated",
      event_description: `Policy ${updated.policy_code} v${updated.version} updated by ${user.email}: status ${before.status} → ${updated.status}.`,
      actor_id: user.id,
      metadata: {
        policy_id: updated.id,
        before_status: before.status,
        after_status: updated.status,
      },
    });

    return NextResponse.json({ success: true, policy: updated });
  } catch (err) {
    const res = toErrorResponse(err);
    return NextResponse.json(res.body, { status: res.status });
  }
}

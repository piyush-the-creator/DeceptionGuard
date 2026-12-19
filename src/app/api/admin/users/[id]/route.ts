import { NextResponse } from "next/server";
import { z } from "zod";
import { requirePermission } from "@/lib/auth/session";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { AppError, toErrorResponse } from "@/lib/errors/app-error";
import { UserRoleSchema } from "@/lib/validation/common.schema";
import { appendAuditEvent } from "@/repositories/audit.repository";

const UpdateRoleSchema = z.object({
  role: UserRoleSchema,
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const actor = await requirePermission("users:manage");
    const { id } = await context.params;
    const body = await request.json();
    const parsed = UpdateRoleSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          error: { code: "VALIDATION_ERROR", message: "Invalid role specified." },
        },
        { status: 400 },
      );
    }

    const admin = createSupabaseAdminClient();
    const { data: target } = await admin
      .from("profiles")
      .select("id, full_name, role")
      .eq("id", id)
      .maybeSingle();

    if (!target) {
      throw new AppError("RESOURCE_NOT_FOUND", "User profile not found.", 404);
    }

    // Guard against removing the last remaining admin
    if (target.role === "admin" && parsed.data.role !== "admin") {
      const { count } = await admin
        .from("profiles")
        .select("id", { count: "exact", head: true })
        .eq("role", "admin");

      if ((count ?? 0) <= 1) {
        throw new AppError(
          "CONFLICT_ERROR",
          "Cannot remove the last remaining Admin account.",
          409,
        );
      }
    }

    const { data: updated, error } = await admin
      .from("profiles")
      .update({ role: parsed.data.role })
      .eq("id", id)
      .select("id, full_name, role")
      .single();

    if (error || !updated) {
      throw new AppError("DATABASE_ERROR", "Failed to update user role.", 500);
    }

    await appendAuditEvent({
      event_type: "role_changed",
      event_description: `Admin ${actor.email} changed role for ${target.full_name || id} from ${target.role} to ${parsed.data.role}.`,
      actor_id: actor.id,
      metadata: {
        target_user_id: id,
        before_role: target.role,
        after_role: parsed.data.role,
      },
    });

    return NextResponse.json({ success: true, user: updated });
  } catch (err) {
    const res = toErrorResponse(err);
    return NextResponse.json(res.body, { status: res.status });
  }
}

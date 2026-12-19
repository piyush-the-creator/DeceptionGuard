import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAuth } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { AppError, toErrorResponse } from "@/lib/errors/app-error";
import { appendAuditEvent } from "@/repositories/audit.repository";

const UpdateProfileSchema = z.object({
  full_name: z.string().trim().min(1, "Display name cannot be empty").max(120),
});

export async function PATCH(request: Request) {
  try {
    const user = await requireAuth();
    const body = await request.json();
    const parsed = UpdateProfileSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          error: {
            code: "VALIDATION_ERROR",
            message: parsed.error.issues[0]?.message ?? "Invalid profile input.",
          },
        },
        { status: 400 },
      );
    }

    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase
      .from("profiles")
      .update({ full_name: parsed.data.full_name })
      .eq("id", user.id)
      .select("id, full_name, role")
      .single();

    if (error || !data) {
      throw new AppError("DATABASE_ERROR", "Failed to update display name.", 500);
    }

    await appendAuditEvent({
      event_type: "profile_updated",
      event_description: `User ${user.email} updated display name to "${parsed.data.full_name}".`,
      actor_id: user.id,
    });

    return NextResponse.json({ success: true, profile: data });
  } catch (err) {
    const res = toErrorResponse(err);
    return NextResponse.json(res.body, { status: res.status });
  }
}

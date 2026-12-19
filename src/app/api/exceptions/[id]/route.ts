import { NextResponse } from "next/server";
import { z } from "zod";
import { requirePermission } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { AppError, toErrorResponse } from "@/lib/errors/app-error";
import { ExceptionStatusSchema } from "@/lib/validation/common.schema";
import { updateExceptionStatus } from "@/repositories/exception.repository";
import { appendAuditEvent } from "@/repositories/audit.repository";
import type { ExceptionRecord } from "@/types";

const UpdateExceptionSchema = z.object({
  status: ExceptionStatusSchema,
  reason: z.string().trim().min(3, "A reason is required for status changes").max(500),
});

function withComputedExpiry(ex: ExceptionRecord): ExceptionRecord {
  if (
    ex.status === "approved" &&
    ex.effective_until &&
    new Date(ex.effective_until).getTime() < Date.now()
  ) {
    return { ...ex, status: "expired" };
  }
  return ex;
}

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    await requirePermission("exceptions:read");
    const { id } = await context.params;
    const supabase = await createSupabaseServerClient();

    const { data: ex, error } = await supabase
      .from("exceptions")
      .select("*")
      .eq("id", id)
      .maybeSingle();

    if (error) {
      throw new AppError("DATABASE_ERROR", "Failed to load exception.", 500);
    }
    if (!ex) {
      throw new AppError("RESOURCE_NOT_FOUND", "Exception not found.", 404);
    }

    let relatedCase = null;
    if (ex.case_id) {
      const { data: c } = await supabase
        .from("cases")
        .select("id, case_reference, customer_reference, status")
        .eq("id", ex.case_id)
        .maybeSingle();
      relatedCase = c ?? null;
    }

    return NextResponse.json({
      success: true,
      exception: withComputedExpiry(ex as ExceptionRecord),
      related_case: relatedCase,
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
    const user = await requirePermission("exceptions:manage");
    const { id } = await context.params;
    const body = await request.json();
    const parsed = UpdateExceptionSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          error: {
            code: "VALIDATION_ERROR",
            message: parsed.error.issues[0]?.message ?? "Invalid exception update.",
          },
        },
        { status: 400 },
      );
    }

    const updated = await updateExceptionStatus(id, parsed.data.status);

    await appendAuditEvent({
      case_id: updated.case_id ?? null,
      event_type: parsed.data.status === "revoked" ? "exception_revoked" : "exception_updated",
      event_description: `Exception ${updated.exception_code} set to ${parsed.data.status} by ${user.email}: ${parsed.data.reason}`,
      actor_id: user.id,
      metadata: {
        exception_id: updated.id,
        status: parsed.data.status,
        reason: parsed.data.reason,
      },
    });

    return NextResponse.json({ success: true, exception: withComputedExpiry(updated) });
  } catch (err) {
    const res = toErrorResponse(err);
    return NextResponse.json(res.body, { status: res.status });
  }
}

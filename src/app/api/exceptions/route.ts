import { NextResponse } from "next/server";
import { z } from "zod";
import { requirePermission } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { AppError, toErrorResponse } from "@/lib/errors/app-error";
import { ExceptionStatusSchema } from "@/lib/validation/common.schema";
import { createException } from "@/repositories/exception.repository";
import { appendAuditEvent } from "@/repositories/audit.repository";
import type { ExceptionRecord } from "@/types";

const CreateExceptionSchema = z.object({
  exception_code: z.string().trim().min(1, "Exception code is required").max(100),
  case_id: z.string().uuid().nullable().optional(),
  transaction_reference: z.string().trim().max(100).nullable().optional(),
  approved_by: z.string().trim().min(1, "Approver is required").max(120),
  approval_authority: z.string().trim().min(1, "Approval authority is required").max(100),
  status: ExceptionStatusSchema.default("approved"),
  effective_from: z.string().datetime(),
  effective_until: z.string().datetime(),
  supporting_evidence_id: z.string().uuid().nullable().optional(),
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

export async function GET(request: Request) {
  try {
    await requirePermission("exceptions:read");
    const { searchParams } = new URL(request.url);
    const caseId = searchParams.get("case_id") ?? undefined;
    const rawStatus = searchParams.get("status");
    const search = searchParams.get("search")?.trim() || undefined;
    const limit = Math.min(Math.max(Number(searchParams.get("limit") ?? 50) || 50, 1), 200);
    const offset = Math.max(Number(searchParams.get("offset") ?? 0) || 0, 0);

    const statusParsed = rawStatus ? ExceptionStatusSchema.safeParse(rawStatus) : null;
    if (statusParsed && !statusParsed.success) {
      return NextResponse.json(
        { success: false, error: { code: "VALIDATION_ERROR", message: "Invalid status filter." } },
        { status: 400 },
      );
    }

    const supabase = await createSupabaseServerClient();
    let query = supabase
      .from("exceptions")
      .select("*")
      .order("created_at", { ascending: false });

    if (caseId) query = query.eq("case_id", caseId);
    if (search) {
      query = query.or(
        `exception_code.ilike.%${search}%,approved_by.ilike.%${search}%,transaction_reference.ilike.%${search}%`,
      );
    }

    const { data, error } = await query;
    if (error) {
      throw new AppError("DATABASE_ERROR", "Failed to load exceptions.", 500);
    }

    const computed = ((data ?? []) as ExceptionRecord[]).map(withComputedExpiry);
    const filtered = statusParsed?.success
      ? computed.filter((ex) => ex.status === statusParsed.data)
      : computed;

    return NextResponse.json({
      success: true,
      exceptions: filtered.slice(offset, offset + limit),
      total: filtered.length,
    });
  } catch (err) {
    const res = toErrorResponse(err);
    return NextResponse.json(res.body, { status: res.status });
  }
}

export async function POST(request: Request) {
  try {
    const user = await requirePermission("exceptions:manage");
    const body = await request.json();
    const parsed = CreateExceptionSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          error: {
            code: "VALIDATION_ERROR",
            message: parsed.error.issues[0]?.message ?? "Invalid exception input.",
          },
        },
        { status: 400 },
      );
    }

    if (new Date(parsed.data.effective_until) <= new Date(parsed.data.effective_from)) {
      return NextResponse.json(
        {
          success: false,
          error: {
            code: "VALIDATION_ERROR",
            message: "effective_until must be after effective_from.",
          },
        },
        { status: 400 },
      );
    }

    const supabase = await createSupabaseServerClient();
    const { data: existing } = await supabase
      .from("exceptions")
      .select("id")
      .eq("exception_code", parsed.data.exception_code)
      .maybeSingle();

    if (existing) {
      return NextResponse.json(
        {
          success: false,
          error: {
            code: "CONFLICT_ERROR",
            message: `Exception code "${parsed.data.exception_code}" already exists.`,
          },
        },
        { status: 409 },
      );
    }

    const created = await createException(parsed.data);

    await appendAuditEvent({
      case_id: created.case_id ?? null,
      event_type: "exception_created",
      event_description: `Exception ${created.exception_code} created by ${user.email} (${created.approval_authority}).`,
      actor_id: user.id,
      metadata: { exception_id: created.id, exception_code: created.exception_code },
    });

    return NextResponse.json({ success: true, exception: withComputedExpiry(created) }, { status: 201 });
  } catch (err) {
    const res = toErrorResponse(err);
    return NextResponse.json(res.body, { status: res.status });
  }
}

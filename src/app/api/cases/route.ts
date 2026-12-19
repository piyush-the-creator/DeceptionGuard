import { NextResponse } from "next/server";
import { requirePermission } from "@/lib/auth/session";
import { toErrorResponse } from "@/lib/errors/app-error";
import { CaseStatusSchema, CreateCaseInputSchema } from "@/lib/validation/common.schema";
import { createCase, listCases } from "@/repositories/case.repository";
import { appendAuditEvent } from "@/repositories/audit.repository";

export async function GET(request: Request) {
  try {
    await requirePermission("cases:read");
    const { searchParams } = new URL(request.url);
    const rawStatus = searchParams.get("status");
    const search = searchParams.get("search") ?? undefined;
    const limit = Math.min(Number(searchParams.get("limit") ?? 50) || 50, 100);
    const offset = Math.max(Number(searchParams.get("offset") ?? 0) || 0, 0);

    const statusParsed = rawStatus ? CaseStatusSchema.safeParse(rawStatus) : null;
    if (statusParsed && !statusParsed.success) {
      return NextResponse.json(
        {
          success: false,
          error: { code: "VALIDATION_ERROR", message: "Invalid case status filter." },
        },
        { status: 400 },
      );
    }
    const status = statusParsed?.success ? statusParsed.data : undefined;
    const { cases, total } = await listCases({ status, search, limit, offset });

    return NextResponse.json({ success: true, cases, total });
  } catch (err) {
    const res = toErrorResponse(err);
    return NextResponse.json(res.body, { status: res.status });
  }
}

export async function POST(request: Request) {
  try {
    const user = await requirePermission("cases:create");
    const body = await request.json();
    const parsed = CreateCaseInputSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          error: {
            code: "VALIDATION_ERROR",
            message: parsed.error.issues[0]?.message ?? "Invalid case input.",
          },
        },
        { status: 400 },
      );
    }

    const caseRef =
      parsed.data.case_reference ??
      `CASE-${Date.now().toString(36).toUpperCase()}`;

    const created = await createCase({
      case_reference: caseRef,
      customer_reference: parsed.data.customer_reference,
      category: parsed.data.category,
      customer_message: parsed.data.customer_message,
      created_by: user.id,
    });

    await appendAuditEvent({
      case_id: created.id,
      event_type: "case_created",
      event_description: `Case ${created.case_reference} created.`,
      actor_id: user.id,
    });

    return NextResponse.json({ success: true, case: created }, { status: 201 });
  } catch (err) {
    const res = toErrorResponse(err);
    return NextResponse.json(res.body, { status: res.status });
  }
}

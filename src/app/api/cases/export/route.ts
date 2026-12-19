import { NextResponse } from "next/server";
import { requirePermission } from "@/lib/auth/session";
import { toErrorResponse } from "@/lib/errors/app-error";
import { CaseStatusSchema } from "@/lib/validation/common.schema";
import { listCases } from "@/repositories/case.repository";
import { buildCsv } from "@/lib/utils/csv";

export async function GET(request: Request) {
  try {
    await requirePermission("users:manage");
    const { searchParams } = new URL(request.url);
    const rawStatus = searchParams.get("status");
    const search = searchParams.get("search")?.trim() || undefined;

    const statusParsed = rawStatus ? CaseStatusSchema.safeParse(rawStatus) : null;
    if (statusParsed && !statusParsed.success) {
      return NextResponse.json(
        { success: false, error: { code: "VALIDATION_ERROR", message: "Invalid status filter." } },
        { status: 400 },
      );
    }

    const { cases } = await listCases({
      status: statusParsed?.success ? statusParsed.data : undefined,
      search,
      limit: 1000,
      offset: 0,
    });

    const csv = buildCsv(
      ["Case Reference", "Customer Reference", "Category", "Status", "Submitted At (UTC)"],
      cases.map((c) => [
        c.case_reference,
        c.customer_reference,
        c.category,
        c.status,
        c.created_at,
      ]),
    );

    return new NextResponse(csv, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": 'attachment; filename="deceptionguard-cases.csv"',
      },
    });
  } catch (err) {
    const res = toErrorResponse(err);
    return NextResponse.json(res.body, { status: res.status });
  }
}

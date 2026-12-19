import { NextResponse } from "next/server";
import { requirePermission } from "@/lib/auth/session";
import { toErrorResponse } from "@/lib/errors/app-error";
import { queryFilteredAuditLogs } from "@/app/api/audit/route";
import { buildCsv } from "@/lib/utils/csv";

export async function GET(request: Request) {
  try {
    await requirePermission("users:manage");
    const { searchParams } = new URL(request.url);
    const search = searchParams.get("search")?.trim() || undefined;
    const eventType = searchParams.get("event_type")?.trim() || undefined;
    const actor = searchParams.get("actor")?.trim() || undefined;
    const from = searchParams.get("from")?.trim() || undefined;
    const to = searchParams.get("to")?.trim() || undefined;

    const { logs } = await queryFilteredAuditLogs({
      search,
      eventType,
      actor,
      from,
      to,
      limit: 1000,
      offset: 0,
    });

    const csv = buildCsv(
      ["Audit ID", "Timestamp (UTC)", "Event Type", "Case Reference", "Actor", "Description"],
      logs.map((l) => [
        l.id,
        l.created_at,
        l.event_type,
        l.case_reference ?? "",
        l.actor_label,
        l.event_description,
      ]),
    );

    return new NextResponse(csv, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": 'attachment; filename="deceptionguard-audit-logs.csv"',
      },
    });
  } catch (err) {
    const res = toErrorResponse(err);
    return NextResponse.json(res.body, { status: res.status });
  }
}

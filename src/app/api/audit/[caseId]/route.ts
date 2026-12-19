import { NextResponse } from "next/server";
import { requirePermission } from "@/lib/auth/session";
import { AppError, toErrorResponse } from "@/lib/errors/app-error";
import { getCaseByIdOrRef } from "@/repositories/case.repository";
import { listAuditLogsByCaseId } from "@/repositories/audit.repository";

export async function GET(
  _request: Request,
  context: { params: Promise<{ caseId: string }> },
) {
  try {
    await requirePermission("audit:read");
    const { caseId } = await context.params;
    const found = await getCaseByIdOrRef(caseId);
    if (!found) {
      throw new AppError("RESOURCE_NOT_FOUND", "Case not found.", 404);
    }

    const auditLogs = await listAuditLogsByCaseId(found.id);
    return NextResponse.json({ success: true, audit_logs: auditLogs });
  } catch (err) {
    const res = toErrorResponse(err);
    return NextResponse.json(res.body, { status: res.status });
  }
}

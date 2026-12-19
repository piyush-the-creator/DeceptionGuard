import { NextResponse } from "next/server";
import { requirePermission } from "@/lib/auth/session";
import { AppError, toErrorResponse } from "@/lib/errors/app-error";
import { getDecisionById } from "@/repositories/decision.repository";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    await requirePermission("cases:read");
    const { id } = await context.params;
    const decision = await getDecisionById(id);
    if (!decision) {
      throw new AppError("RESOURCE_NOT_FOUND", "Decision not found.", 404);
    }
    return NextResponse.json({ success: true, decision });
  } catch (err) {
    const res = toErrorResponse(err);
    return NextResponse.json(res.body, { status: res.status });
  }
}

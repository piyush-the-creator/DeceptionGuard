import { NextResponse } from "next/server";
import { requirePermission } from "@/lib/auth/session";
import { toErrorResponse } from "@/lib/errors/app-error";
import { activatePolicy } from "@/repositories/policy.repository";

export async function POST(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    await requirePermission("policies:manage");
    const { id } = await context.params;
    const activated = await activatePolicy(id);
    return NextResponse.json({ success: true, policy: activated });
  } catch (err) {
    const res = toErrorResponse(err);
    return NextResponse.json(res.body, { status: res.status });
  }
}

import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth/session";
import { toErrorResponse } from "@/lib/errors/app-error";

export async function GET() {
  try {
    const user = await requireAuth();
    return NextResponse.json({ success: true, user });
  } catch (err) {
    const res = toErrorResponse(err);
    return NextResponse.json(res.body, { status: res.status });
  }
}

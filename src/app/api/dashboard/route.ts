import { NextResponse } from "next/server";
import { requirePermission } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { toErrorResponse } from "@/lib/errors/app-error";

export async function GET() {
  try {
    await requirePermission("cases:read");
    const supabase = await createSupabaseServerClient();

    const [{ data: cases }, { data: decisions }] = await Promise.all([
      supabase
        .from("cases")
        .select("id, case_reference, customer_reference, category, status, created_at")
        .order("created_at", { ascending: false })
        .limit(50),
      supabase
        .from("decisions")
        .select("id, case_id, outcome, reason_code, created_at")
        .order("created_at", { ascending: false })
        .limit(100),
    ]);

    const caseList = cases ?? [];
    const decisionList = decisions ?? [];

    const counts = {
      total_cases: caseList.length,
      approve: decisionList.filter((d) => d.outcome === "approve").length,
      reject: decisionList.filter((d) => d.outcome === "reject").length,
      request_info: decisionList.filter((d) => d.outcome === "request_info").length,
      escalate: decisionList.filter((d) => d.outcome === "escalate").length,
      pending_reviews: caseList.filter(
        (c) => c.status === "needs_review" || c.status === "new",
      ).length,
    };

    return NextResponse.json({
      success: true,
      counts,
      recent_cases: caseList.slice(0, 8),
      recent_decisions: decisionList.slice(0, 8),
    });
  } catch (err) {
    const res = toErrorResponse(err);
    return NextResponse.json(res.body, { status: res.status });
  }
}

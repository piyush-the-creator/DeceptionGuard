import { NextResponse } from "next/server";
import { requirePermission } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { toErrorResponse } from "@/lib/errors/app-error";
import {
  computeDashboardMetrics,
  type DashboardCaseRow,
  type DashboardDecisionRow,
} from "@/modules/dashboard/dashboard-metrics";

export async function GET() {
  try {
    await requirePermission("cases:read");
    const supabase = await createSupabaseServerClient();

    const [{ data: cases }, { data: decisions }] = await Promise.all([
      supabase
        .from("cases")
        .select("id, case_reference, customer_reference, category, status, created_at")
        .order("created_at", { ascending: false })
        .limit(1000),
      supabase
        .from("decisions")
        .select("id, case_id, outcome, reason_code, created_at")
        .order("created_at", { ascending: false })
        .limit(2000),
    ]);

    const metrics = computeDashboardMetrics(
      (cases ?? []) as DashboardCaseRow[],
      (decisions ?? []) as DashboardDecisionRow[],
      8,
    );

    return NextResponse.json({
      success: true,
      ...metrics,
    });
  } catch (err) {
    const res = toErrorResponse(err);
    return NextResponse.json(res.body, { status: res.status });
  }
}

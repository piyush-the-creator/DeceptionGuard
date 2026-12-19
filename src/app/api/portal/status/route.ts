import { NextResponse } from "next/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { toErrorResponse } from "@/lib/errors/app-error";
import { checkRateLimit } from "@/lib/validation/rate-limit";

export async function GET(request: Request) {
  try {
    const ip = request.headers.get("x-forwarded-for") ?? "portal-anon";
    checkRateLimit(`portal:status:${ip}`, 30, 60_000);

    const { searchParams } = new URL(request.url);
    const caseRef = searchParams.get("case_reference")?.trim();
    const customerRef = searchParams.get("customer_reference")?.trim();

    if (!caseRef || !customerRef) {
      return NextResponse.json(
        {
          success: false,
          error: {
            code: "VALIDATION_ERROR",
            message: "Both case_reference and customer_reference are required.",
          },
        },
        { status: 400 },
      );
    }

    const admin = createSupabaseAdminClient();
    const { data: foundCase } = await admin
      .from("cases")
      .select("id, case_reference, customer_reference, category, status, created_at")
      .eq("case_reference", caseRef)
      .eq("customer_reference", customerRef)
      .maybeSingle();

    if (!foundCase) {
      return NextResponse.json(
        {
          success: false,
          error: {
            code: "RESOURCE_NOT_FOUND",
            message: "No matching request found for those references.",
          },
        },
        { status: 404 },
      );
    }

    const { data: latestDecision } = await admin
      .from("decisions")
      .select("outcome, missing_fields, created_at")
      .eq("case_id", foundCase.id)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    return NextResponse.json({
      success: true,
      request: {
        case_reference: foundCase.case_reference,
        category: foundCase.category,
        status: foundCase.status,
        submitted_at: foundCase.created_at,
        outcome: latestDecision?.outcome ?? null,
        missing_fields: (latestDecision?.missing_fields as string[] | undefined) ?? [],
      },
    });
  } catch (err) {
    const res = toErrorResponse(err);
    return NextResponse.json(res.body, { status: res.status });
  }
}

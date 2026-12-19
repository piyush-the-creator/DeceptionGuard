import { NextResponse } from "next/server";
import { z } from "zod";
import { requirePermission } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { AppError, toErrorResponse } from "@/lib/errors/app-error";
import { DecisionOutcomeSchema } from "@/lib/validation/common.schema";

const CreateScenarioSchema = z.object({
  name: z.string().trim().min(1).max(200),
  description: z.string().trim().min(1).max(1000),
  category: z.string().trim().min(1).max(100),
  input_data: z.record(z.string(), z.unknown()),
  expected_outcome: DecisionOutcomeSchema,
  expected_evidence_ids: z.array(z.string()).default([]),
});

export async function GET() {
  try {
    await requirePermission("scenarios:run");
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase
      .from("test_scenarios")
      .select("*")
      .order("created_at", { ascending: false });

    if (error) {
      throw new AppError("DATABASE_ERROR", "Failed to load scenarios.", 500);
    }
    return NextResponse.json({ success: true, scenarios: data ?? [] });
  } catch (err) {
    const res = toErrorResponse(err);
    return NextResponse.json(res.body, { status: res.status });
  }
}

export async function POST(request: Request) {
  try {
    await requirePermission("policies:manage");
    const body = await request.json();
    const parsed = CreateScenarioSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          error: {
            code: "VALIDATION_ERROR",
            message: parsed.error.issues[0]?.message ?? "Invalid scenario input.",
          },
        },
        { status: 400 },
      );
    }

    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase
      .from("test_scenarios")
      .insert(parsed.data)
      .select("*")
      .single();

    if (error || !data) {
      throw new AppError("DATABASE_ERROR", "Failed to create scenario.", 500);
    }
    return NextResponse.json({ success: true, scenario: data }, { status: 201 });
  } catch (err) {
    const res = toErrorResponse(err);
    return NextResponse.json(res.body, { status: res.status });
  }
}

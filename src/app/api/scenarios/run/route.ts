import { NextResponse } from "next/server";
import { z } from "zod";
import { requirePermission } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { AppError, toErrorResponse } from "@/lib/errors/app-error";
import { evaluateDecision } from "@/modules/decision/decision-engine";
import { parseAndNormalizeClaims } from "@/modules/claims/claim-parser";
import type { EvidenceRecord, ExceptionRecord, PolicyDefinition } from "@/types";

const RunScenariosSchema = z.object({
  scenario_ids: z.array(z.string().uuid()).min(1).max(50).optional(),
});

export async function POST(request: Request) {
  try {
    await requirePermission("scenarios:run");
    const body = await request.json().catch(() => ({}));
    const parsed = RunScenariosSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          error: { code: "VALIDATION_ERROR", message: "Invalid scenario run request." },
        },
        { status: 400 },
      );
    }

    const supabase = await createSupabaseServerClient();
    let query = supabase.from("test_scenarios").select("*");
    if (parsed.data.scenario_ids) {
      query = query.in("id", parsed.data.scenario_ids);
    }

    const { data: scenarios, error } = await query;
    if (error) {
      throw new AppError("DATABASE_ERROR", "Failed to load test scenarios.", 500);
    }

    const runs = [];
    for (const s of scenarios ?? []) {
      const inputData = (s.input_data ?? {}) as {
        claims?: unknown[];
        evidence_records?: EvidenceRecord[];
        policies?: PolicyDefinition[];
        exceptions?: ExceptionRecord[];
        register_available?: boolean;
      };

      const { claims } = parseAndNormalizeClaims(inputData.claims ?? []);
      const evalOut = evaluateDecision({
        case_id: s.id,
        claims,
        evidence_records: inputData.evidence_records ?? [],
        policies: inputData.policies ?? [],
        exceptions: inputData.exceptions ?? [],
        register_available: inputData.register_available ?? true,
      });

      const actualOutcome = evalOut.result.decision;
      const expectedOutcome = s.expected_outcome;
      const expectedEv = (s.expected_evidence_ids ?? []) as string[];
      const evidenceMatch = expectedEv.every((id) =>
        evalOut.result.evidence_ids.includes(id),
      );
      const passed = actualOutcome === expectedOutcome && evidenceMatch;

      const { data: runRow } = await supabase
        .from("scenario_runs")
        .insert({
          scenario_id: s.id,
          actual_outcome: actualOutcome,
          expected_outcome: expectedOutcome,
          evidence_match: evidenceMatch,
          passed,
          result_data: evalOut.result,
        })
        .select("*")
        .single();

      runs.push(runRow ?? { scenario_id: s.id, actual_outcome: actualOutcome, expected_outcome: expectedOutcome, passed });
    }

    return NextResponse.json({ success: true, runs });
  } catch (err) {
    const res = toErrorResponse(err);
    return NextResponse.json(res.body, { status: res.status });
  }
}

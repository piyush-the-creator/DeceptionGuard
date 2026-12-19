import { NextResponse } from "next/server";
import { requirePermission } from "@/lib/auth/session";
import { toErrorResponse } from "@/lib/errors/app-error";
import { checkRateLimit } from "@/lib/validation/rate-limit";
import {
  createDefaultEvaluationDependencies,
  orchestrateCaseEvaluation,
} from "@/modules/decision/decision-orchestrator";

export async function POST(request: Request) {
  try {
    const user = await requirePermission("cases:evaluate");
    checkRateLimit(`evaluate:${user.id}`, 30, 60_000);

    const body = await request.json();
    const deps = await createDefaultEvaluationDependencies();
    const output = await orchestrateCaseEvaluation(body, user.id, deps);

    return NextResponse.json({
      success: true,
      decision_id: output.decision_id,
      ...output.result,
      extraction_metadata: output.extraction.metadata,
      verification: {
        claim_results: output.engine_output.verification.claim_results,
        verified_facts: output.engine_output.verification.verified_facts,
        evaluated_evidence: output.engine_output.verification.evaluated_evidence,
      },
    });
  } catch (err) {
    const res = toErrorResponse(err);
    return NextResponse.json(res.body, { status: res.status });
  }
}

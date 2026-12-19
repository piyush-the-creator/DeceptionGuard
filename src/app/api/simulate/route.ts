import { NextResponse } from "next/server";
import { z } from "zod";
import { requirePermission } from "@/lib/auth/session";
import { AppError, toErrorResponse } from "@/lib/errors/app-error";
import { checkRateLimit } from "@/lib/validation/rate-limit";
import { getCaseByIdOrRef } from "@/repositories/case.repository";
import { listEvidence } from "@/repositories/evidence.repository";
import { listPolicies } from "@/repositories/policy.repository";
import { listExceptions } from "@/repositories/exception.repository";
import { appendAuditEvent } from "@/repositories/audit.repository";
import { runCounterfactualSimulation } from "@/modules/simulation/simulation-engine";

const SimulateRequestSchema = z.object({
  case_id: z.string().trim().min(1).max(100),
  evidence_ids: z.array(z.string().trim().min(1)).max(100).optional(),
  changes: z
    .array(
      z.object({
        field: z.enum(["verified_exception", "days_since_purchase", "register_available"]),
        value: z.union([z.boolean(), z.number()]),
      }),
    )
    .min(1)
    .max(10),
});

export async function POST(request: Request) {
  try {
    const user = await requirePermission("simulations:run");
    checkRateLimit(`simulate:${user.id}`, 30, 60_000);

    const body = await request.json();
    const parsed = SimulateRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          error: {
            code: "VALIDATION_ERROR",
            message: parsed.error.issues[0]?.message ?? "Invalid simulation input.",
          },
        },
        { status: 400 },
      );
    }

    const caseRecord = await getCaseByIdOrRef(parsed.data.case_id);
    if (!caseRecord) {
      throw new AppError("RESOURCE_NOT_FOUND", "Case not found.", 404);
    }

    const [allEvidence, policies, exceptions] = await Promise.all([
      listEvidence(),
      listPolicies("active"),
      listExceptions(caseRecord.id),
    ]);

    const evidence = parsed.data.evidence_ids
      ? allEvidence.filter((e) => parsed.data.evidence_ids?.includes(e.evidence_code))
      : allEvidence;

    const simulation = runCounterfactualSimulation({
      case_id: caseRecord.case_reference,
      claims: [],
      evidence_records: evidence,
      policies,
      exceptions,
      changes: parsed.data.changes,
    });

    await appendAuditEvent({
      case_id: caseRecord.id,
      event_type: "simulation_executed",
      event_description: simulation.explanation,
      actor_id: user.id,
      metadata: {
        is_hypothetical: true,
        changes: parsed.data.changes,
        simulated_outcome: simulation.simulated_decision,
      },
    });

    return NextResponse.json({ success: true, ...simulation });
  } catch (err) {
    const res = toErrorResponse(err);
    return NextResponse.json(res.body, { status: res.status });
  }
}

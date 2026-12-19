import { NextResponse } from "next/server";
import { z } from "zod";
import { requirePermission } from "@/lib/auth/session";
import { AppError, toErrorResponse } from "@/lib/errors/app-error";
import {
  getCaseByIdOrRef,
  updateCaseStatusSystem,
} from "@/repositories/case.repository";
import { persistDecision } from "@/repositories/decision.repository";
import { appendAuditEvent } from "@/repositories/audit.repository";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import type { CaseStatus, ReasonCode } from "@/types";

const HumanReviewSchema = z.object({
  outcome: z.enum(["approve", "reject", "escalate"]),
  note: z
    .string()
    .trim()
    .min(3, "Please provide a short review reason (at least 3 characters).")
    .max(1000),
});

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const user = await requirePermission("cases:review");
    const { id } = await context.params;
    const body = await request.json();
    const parsed = HumanReviewSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          error: {
            code: "VALIDATION_ERROR",
            message: parsed.error.issues[0]?.message ?? "Invalid review submission.",
          },
        },
        { status: 400 },
      );
    }

    const foundCase = await getCaseByIdOrRef(id);
    if (!foundCase) {
      throw new AppError("RESOURCE_NOT_FOUND", "Case not found.", 404);
    }

    // Idempotency guard: prevent duplicate review decisions on already-completed cases
    if (foundCase.status === "completed") {
      throw new AppError(
        "CONFLICT_ERROR",
        "This case has already been completed and reviewed.",
        409,
      );
    }

    const admin = createSupabaseAdminClient();
    const { data: latestDecision } = await admin
      .from("decisions")
      .select("policy_id, policy_version")
      .eq("case_id", foundCase.id)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    const reasonCode: ReasonCode =
      parsed.data.outcome === "approve"
        ? "VERIFIED_EXCEPTION"
        : parsed.data.outcome === "reject"
          ? "POLICY_VIOLATION"
          : "SYSTEM_REVIEW_REQUIRED";

    const nextStatus: CaseStatus =
      parsed.data.outcome === "escalate" ? "needs_review" : "completed";

    const persisted = await persistDecision({
      caseUuid: foundCase.id,
      policyId: latestDecision?.policy_id ?? null,
      evidenceRecordIds: [],
      engineVersion: "human-review-1.0.0",
      result: {
        case_id: foundCase.case_reference,
        decision: parsed.data.outcome,
        reason_code: reasonCode,
        reason: `Human review (${user.role}): ${parsed.data.note}`,
        evidence_ids: [],
        missing_fields: [],
        policy_version: latestDecision?.policy_version ?? 1,
        verification_status: "human_reviewed",
        timestamp: new Date().toISOString(),
      },
      inputSnapshot: {
        reviewed_by: user.id,
        reviewer_email: user.email,
        reviewer_role: user.role,
        note: parsed.data.note,
      },
    });

    await updateCaseStatusSystem(foundCase.id, nextStatus);

    await appendAuditEvent({
      case_id: foundCase.id,
      decision_id: persisted.id,
      event_type: "human_review_completed",
      event_description: `Human review by ${user.email} (${user.role}): ${parsed.data.outcome} — ${parsed.data.note}`,
      actor_id: user.id,
      metadata: {
        outcome: parsed.data.outcome,
        note: parsed.data.note,
        reviewer_role: user.role,
      },
    });

    return NextResponse.json({
      success: true,
      case_status: nextStatus,
      decision_id: persisted.id,
      outcome: parsed.data.outcome,
    });
  } catch (err) {
    const res = toErrorResponse(err);
    return NextResponse.json(res.body, { status: res.status });
  }
}

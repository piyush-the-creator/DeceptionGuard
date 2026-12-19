import { NextResponse } from "next/server";
import { z } from "zod";
import { requirePermission } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { AppError, toErrorResponse } from "@/lib/errors/app-error";
import { EvidenceStatusSchema } from "@/lib/validation/common.schema";
import { appendAuditEvent } from "@/repositories/audit.repository";

const UpdateEvidenceSchema = z.object({
  title: z.string().trim().min(1).max(200).optional(),
  content: z.string().trim().min(1).max(10000).optional(),
  verification_status: EvidenceStatusSchema.optional(),
  effective_from: z.string().datetime().nullable().optional(),
  effective_until: z.string().datetime().nullable().optional(),
  supersedes_evidence_id: z.string().uuid().nullable().optional(),
  reason: z.string().trim().max(500).optional(),
});

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    await requirePermission("evidence:read");
    const { id } = await context.params;
    const supabase = await createSupabaseServerClient();
    const isUuid =
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);

    const { data: record, error } = await supabase
      .from("evidence_records")
      .select("*")
      .eq(isUuid ? "id" : "evidence_code", id)
      .maybeSingle();

    if (error) {
      throw new AppError("DATABASE_ERROR", "Failed to load evidence record.", 500);
    }
    if (!record) {
      throw new AppError("RESOURCE_NOT_FOUND", "Evidence record not found.", 404);
    }

    const { data: links } = await supabase
      .from("decision_evidence")
      .select("decision_id, evidence_role")
      .eq("evidence_record_id", record.id);

    const decisionIds = (links ?? []).map((l) => l.decision_id as string);
    let referencingDecisions: Array<{
      id: string;
      case_id: string;
      outcome: string;
      reason_code: string;
      created_at: string;
    }> = [];

    if (decisionIds.length > 0) {
      const { data: decs } = await supabase
        .from("decisions")
        .select("id, case_id, outcome, reason_code, created_at")
        .in("id", decisionIds);
      referencingDecisions = decs ?? [];
    }

    return NextResponse.json({
      success: true,
      evidence: record,
      referencing_decisions: referencingDecisions,
    });
  } catch (err) {
    const res = toErrorResponse(err);
    return NextResponse.json(res.body, { status: res.status });
  }
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const user = await requirePermission("evidence:verify");
    const { id } = await context.params;
    const body = await request.json();
    const parsed = UpdateEvidenceSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          error: {
            code: "VALIDATION_ERROR",
            message: parsed.error.issues[0]?.message ?? "Invalid evidence update.",
          },
        },
        { status: 400 },
      );
    }

    const supabase = await createSupabaseServerClient();
    const { data: before } = await supabase
      .from("evidence_records")
      .select("*")
      .eq("id", id)
      .maybeSingle();

    if (!before) {
      throw new AppError("RESOURCE_NOT_FOUND", "Evidence record not found.", 404);
    }

    const updatePayload: Record<string, unknown> = {};
    if (parsed.data.title !== undefined) updatePayload.title = parsed.data.title;
    if (parsed.data.content !== undefined) updatePayload.content = parsed.data.content;
    if (parsed.data.verification_status !== undefined)
      updatePayload.verification_status = parsed.data.verification_status;
    if (parsed.data.effective_from !== undefined)
      updatePayload.effective_from = parsed.data.effective_from;
    if (parsed.data.effective_until !== undefined)
      updatePayload.effective_until = parsed.data.effective_until;
    if (parsed.data.supersedes_evidence_id !== undefined)
      updatePayload.supersedes_evidence_id = parsed.data.supersedes_evidence_id;

    const { data: updated, error } = await supabase
      .from("evidence_records")
      .update(updatePayload)
      .eq("id", id)
      .select("*")
      .single();

    if (error || !updated) {
      throw new AppError("DATABASE_ERROR", "Failed to update evidence record.", 500);
    }

    await appendAuditEvent({
      case_id: updated.case_id ?? null,
      event_type: "evidence_verified",
      event_description: `Evidence ${updated.evidence_code} updated by ${user.email}: status ${before.verification_status} → ${updated.verification_status}.`,
      actor_id: user.id,
      metadata: {
        evidence_id: updated.id,
        before_status: before.verification_status,
        after_status: updated.verification_status,
        reason: parsed.data.reason ?? null,
      },
    });

    return NextResponse.json({ success: true, evidence: updated });
  } catch (err) {
    const res = toErrorResponse(err);
    return NextResponse.json(res.body, { status: res.status });
  }
}

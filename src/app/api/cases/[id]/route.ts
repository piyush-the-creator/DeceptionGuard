import { NextResponse } from "next/server";
import { z } from "zod";
import { requirePermission } from "@/lib/auth/session";
import { AppError, toErrorResponse } from "@/lib/errors/app-error";
import { CaseStatusSchema } from "@/lib/validation/common.schema";
import { getCaseByIdOrRef, updateCaseStatus } from "@/repositories/case.repository";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getEvidenceByCodesOrIds } from "@/repositories/evidence.repository";

const UpdateCaseSchema = z.object({
  status: CaseStatusSchema,
});

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    await requirePermission("cases:read");
    const { id } = await context.params;
    const found = await getCaseByIdOrRef(id);
    if (!found) {
      throw new AppError("RESOURCE_NOT_FOUND", "Case not found.", 404);
    }

    const supabase = await createSupabaseServerClient();
    const { data: latestDecision } = await supabase
      .from("decisions")
      .select("*")
      .eq("case_id", found.id)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    let policy: { policy_code: string; name: string; version: number; status: string } | null = null;
    let evidenceRecords: Awaited<ReturnType<typeof getEvidenceByCodesOrIds>> = [];

    if (latestDecision) {
      if (latestDecision.policy_id) {
        const { data: pol } = await supabase
          .from("policies")
          .select("policy_code, name, version, status")
          .eq("id", latestDecision.policy_id)
          .maybeSingle();
        policy = pol ?? null;
      }

      const { data: decEvidence } = await supabase
        .from("decision_evidence")
        .select("evidence_record_id")
        .eq("decision_id", latestDecision.id);

      const snapshotIds = Array.isArray(latestDecision.input_snapshot?.evidence_ids)
        ? (latestDecision.input_snapshot.evidence_ids as string[])
        : [];
      const linkedIds = (decEvidence ?? []).map((r) => r.evidence_record_id as string);
      const combinedRefs = Array.from(new Set([...snapshotIds, ...linkedIds]));

      if (combinedRefs.length > 0) {
        evidenceRecords = await getEvidenceByCodesOrIds(combinedRefs);
      }
    }

    return NextResponse.json({
      success: true,
      case: found,
      latest_decision: latestDecision ?? null,
      policy,
      evidence_records: evidenceRecords,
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
    await requirePermission("cases:review");
    const { id } = await context.params;
    const body = await request.json();
    const parsed = UpdateCaseSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          error: {
            code: "VALIDATION_ERROR",
            message: parsed.error.issues[0]?.message ?? "Invalid case update.",
          },
        },
        { status: 400 },
      );
    }

    const found = await getCaseByIdOrRef(id);
    if (!found) {
      throw new AppError("RESOURCE_NOT_FOUND", "Case not found.", 404);
    }

    const updated = await updateCaseStatus(found.id, parsed.data.status);
    return NextResponse.json({ success: true, case: updated });
  } catch (err) {
    const res = toErrorResponse(err);
    return NextResponse.json(res.body, { status: res.status });
  }
}

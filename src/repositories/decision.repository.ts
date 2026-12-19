import "server-only";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { AppError } from "@/lib/errors/app-error";
import type { DecisionRecord, DecisionResult } from "@/types";

export async function persistDecision(input: {
  caseUuid: string;
  result: DecisionResult;
  policyId: string | null;
  evidenceRecordIds: string[];
  inputSnapshot: Record<string, unknown>;
  engineVersion?: string;
}): Promise<DecisionRecord> {
  const admin = createSupabaseAdminClient();

  const { data, error } = await admin
    .from("decisions")
    .insert({
      case_id: input.caseUuid,
      outcome: input.result.decision,
      reason_code: input.result.reason_code,
      explanation: input.result.reason,
      policy_id: input.policyId,
      policy_version: input.result.policy_version,
      missing_fields: input.result.missing_fields,
      input_snapshot: input.inputSnapshot,
      engine_version: input.engineVersion ?? "1.0.0",
    })
    .select("*")
    .single();

  if (error || !data) {
    throw new AppError("DATABASE_ERROR", "Failed to persist decision.", 500);
  }

  if (input.evidenceRecordIds.length > 0) {
    const rows = input.evidenceRecordIds.map((evId) => ({
      decision_id: data.id,
      evidence_record_id: evId,
      evidence_role: "supporting",
    }));
    await admin.from("decision_evidence").insert(rows);
  }

  return data as DecisionRecord;
}

export async function getDecisionById(id: string): Promise<DecisionRecord | null> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("decisions")
    .select("*")
    .eq("id", id)
    .maybeSingle();

  if (error) {
    throw new AppError("DATABASE_ERROR", "Failed to retrieve decision.", 500);
  }
  return (data as DecisionRecord | null) ?? null;
}

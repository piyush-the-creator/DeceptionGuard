import "server-only";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { AppError } from "@/lib/errors/app-error";
import type { ExceptionRecord, ExceptionStatus } from "@/types";

export async function listExceptions(caseId?: string): Promise<ExceptionRecord[]> {
  const supabase = await createSupabaseServerClient();
  let query = supabase
    .from("exceptions")
    .select("*")
    .order("created_at", { ascending: false });

  if (caseId) {
    query = query.eq("case_id", caseId);
  }

  const { data, error } = await query;
  if (error) {
    throw new AppError("DATABASE_ERROR", "Failed to load exceptions.", 500);
  }
  return (data ?? []) as ExceptionRecord[];
}

export async function createException(input: {
  exception_code: string;
  case_id?: string | null;
  transaction_reference?: string | null;
  approved_by: string;
  approval_authority: string;
  status: ExceptionStatus;
  effective_from: string;
  effective_until: string;
  supporting_evidence_id?: string | null;
}): Promise<ExceptionRecord> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("exceptions")
    .insert(input)
    .select("*")
    .single();

  if (error || !data) {
    throw new AppError("DATABASE_ERROR", "Failed to create exception record.", 500);
  }
  return data as ExceptionRecord;
}

export async function updateExceptionStatus(
  id: string,
  status: ExceptionStatus,
): Promise<ExceptionRecord> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("exceptions")
    .update({ status })
    .eq("id", id)
    .select("*")
    .single();

  if (error || !data) {
    throw new AppError("DATABASE_ERROR", "Failed to update exception status.", 500);
  }
  return data as ExceptionRecord;
}

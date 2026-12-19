import "server-only";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { AppError } from "@/lib/errors/app-error";
import type { CaseRecord, CaseStatus } from "@/types";

export async function listCases(filters?: {
  status?: CaseStatus;
  search?: string;
  limit?: number;
  offset?: number;
}): Promise<{ cases: CaseRecord[]; total: number }> {
  const supabase = await createSupabaseServerClient();
  const limit = filters?.limit ?? 50;
  const offset = filters?.offset ?? 0;

  let query = supabase
    .from("cases")
    .select("*", { count: "exact" })
    .order("created_at", { ascending: false })
    .range(offset, offset + limit - 1);

  if (filters?.status) {
    query = query.eq("status", filters.status);
  }
  if (filters?.search) {
    query = query.or(
      `case_reference.ilike.%${filters.search}%,customer_reference.ilike.%${filters.search}%`,
    );
  }

  const { data, count, error } = await query;
  if (error) {
    throw new AppError("DATABASE_ERROR", "Failed to load cases.", 500);
  }
  const rows = (data ?? []) as CaseRecord[];
  return { cases: rows, total: count ?? rows.length };
}

export async function getCaseByIdOrRef(idOrRef: string): Promise<CaseRecord | null> {
  const supabase = await createSupabaseServerClient();
  const isUuid =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(idOrRef);

  const { data, error } = await supabase
    .from("cases")
    .select("*")
    .eq(isUuid ? "id" : "case_reference", idOrRef)
    .maybeSingle();

  if (error) {
    throw new AppError("DATABASE_ERROR", "Failed to retrieve case.", 500);
  }
  return (data as CaseRecord | null) ?? null;
}

export async function createCase(input: {
  case_reference: string;
  customer_reference: string;
  category: string;
  customer_message: string;
  created_by: string;
}): Promise<CaseRecord> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("cases")
    .insert({
      case_reference: input.case_reference,
      customer_reference: input.customer_reference,
      category: input.category,
      customer_message: input.customer_message,
      status: "new",
      created_by: input.created_by,
    })
    .select("*")
    .single();

  if (error || !data) {
    throw new AppError("DATABASE_ERROR", "Failed to create case.", 500);
  }
  return data as CaseRecord;
}

export async function updateCaseStatus(id: string, status: CaseStatus): Promise<CaseRecord> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("cases")
    .update({ status })
    .eq("id", id)
    .select("*")
    .single();

  if (error || !data) {
    throw new AppError("DATABASE_ERROR", "Failed to update case status.", 500);
  }
  return data as CaseRecord;
}

export async function updateCaseStatusSystem(id: string, status: CaseStatus): Promise<void> {
  const admin = createSupabaseAdminClient();
  const { error } = await admin.from("cases").update({ status }).eq("id", id);
  if (error) {
    throw new AppError("DATABASE_ERROR", "Failed to update case lifecycle status.", 500);
  }
}

import "server-only";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { AppError } from "@/lib/errors/app-error";
import type { EvidenceAuthorityLevel, EvidenceRecord, EvidenceSourceType, EvidenceStatus } from "@/types";

export async function listEvidence(filters?: {
  status?: EvidenceStatus;
  source_type?: EvidenceSourceType;
  search?: string;
  limit?: number;
}): Promise<EvidenceRecord[]> {
  const supabase = await createSupabaseServerClient();
  let query = supabase
    .from("evidence_records")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(filters?.limit ?? 100);

  if (filters?.status) {
    query = query.eq("verification_status", filters.status);
  }
  if (filters?.source_type) {
    query = query.eq("source_type", filters.source_type);
  }
  if (filters?.search) {
    query = query.or(
      `evidence_code.ilike.%${filters.search}%,title.ilike.%${filters.search}%`,
    );
  }

  const { data, error } = await query;
  if (error) {
    throw new AppError("DATABASE_ERROR", "Failed to load evidence records.", 500);
  }
  return (data ?? []) as EvidenceRecord[];
}

export async function getEvidenceByCodesOrIds(codesOrIds: string[]): Promise<EvidenceRecord[]> {
  if (codesOrIds.length === 0) return [];
  const supabase = await createSupabaseServerClient();

  const uuids = codesOrIds.filter((v) =>
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v),
  );
  const codes = codesOrIds.filter((v) => !uuids.includes(v));

  const results: EvidenceRecord[] = [];
  if (codes.length > 0) {
    const { data, error } = await supabase
      .from("evidence_records")
      .select("*")
      .in("evidence_code", codes);
    if (error) {
      throw new AppError("DATABASE_ERROR", "Failed to load evidence by code.", 500);
    }
    results.push(...((data ?? []) as EvidenceRecord[]));
  }

  if (uuids.length > 0) {
    const { data, error } = await supabase
      .from("evidence_records")
      .select("*")
      .in("id", uuids);
    if (error) {
      throw new AppError("DATABASE_ERROR", "Failed to load evidence by ID.", 500);
    }
    results.push(...((data ?? []) as EvidenceRecord[]));
  }

  return results;
}

export async function createEvidence(input: {
  evidence_code: string;
  case_id?: string | null;
  source_type: EvidenceSourceType;
  source_reference?: string | null;
  title: string;
  content: string;
  authority_level: EvidenceAuthorityLevel;
  verification_status: EvidenceStatus;
  metadata?: Record<string, unknown>;
}): Promise<EvidenceRecord> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("evidence_records")
    .insert({
      ...input,
      metadata: input.metadata ?? {},
    })
    .select("*")
    .single();

  if (error || !data) {
    throw new AppError("DATABASE_ERROR", "Failed to create evidence record.", 500);
  }
  return data as EvidenceRecord;
}

export async function updateEvidenceVerification(
  id: string,
  verification_status: EvidenceStatus,
): Promise<EvidenceRecord> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("evidence_records")
    .update({ verification_status })
    .eq("id", id)
    .select("*")
    .single();

  if (error || !data) {
    throw new AppError("DATABASE_ERROR", "Failed to update evidence status.", 500);
  }
  return data as EvidenceRecord;
}

import "server-only";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { AppError } from "@/lib/errors/app-error";
import type { PolicyDefinition, PolicyRule, PolicyStatus } from "@/types";

export async function listPolicies(status?: PolicyStatus): Promise<PolicyDefinition[]> {
  const supabase = await createSupabaseServerClient();
  let query = supabase
    .from("policies")
    .select("*")
    .order("policy_code", { ascending: true })
    .order("version", { ascending: false });

  if (status) {
    query = query.eq("status", status);
  }

  const { data, error } = await query;
  if (error) {
    throw new AppError("DATABASE_ERROR", "Failed to load policies.", 500);
  }
  return (data ?? []) as PolicyDefinition[];
}

export async function createDraftPolicy(input: {
  policy_code: string;
  name: string;
  version: number;
  description?: string;
  rules_json: PolicyRule[];
  effective_from: string;
  effective_until?: string | null;
  supersedes_policy_id?: string | null;
  created_by: string;
}): Promise<PolicyDefinition> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("policies")
    .insert({
      ...input,
      authority_level: "authoritative",
      status: "draft",
    })
    .select("*")
    .single();

  if (error || !data) {
    throw new AppError("DATABASE_ERROR", "Failed to create draft policy.", 500);
  }
  return data as PolicyDefinition;
}

export async function activatePolicy(policyId: string): Promise<PolicyDefinition> {
  const supabase = await createSupabaseServerClient();
  const { data: target, error: fetchError } = await supabase
    .from("policies")
    .select("*")
    .eq("id", policyId)
    .maybeSingle();

  if (fetchError || !target) {
    throw new AppError("RESOURCE_NOT_FOUND", "Policy not found.", 404);
  }

  if (target.supersedes_policy_id) {
    await supabase
      .from("policies")
      .update({ status: "superseded" })
      .eq("id", target.supersedes_policy_id);
  }

  const { data, error } = await supabase
    .from("policies")
    .update({ status: "active" })
    .eq("id", policyId)
    .select("*")
    .single();

  if (error || !data) {
    throw new AppError("DATABASE_ERROR", "Failed to activate policy.", 500);
  }
  return data as PolicyDefinition;
}

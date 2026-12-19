import "server-only";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { AppError } from "@/lib/errors/app-error";
import type { AuditEvent, AuditEventType } from "@/types";

export async function appendAuditEvent(input: {
  case_id?: string | null;
  decision_id?: string | null;
  event_type: AuditEventType | string;
  event_description: string;
  actor_id?: string | null;
  metadata?: Record<string, unknown>;
}): Promise<void> {
  const admin = createSupabaseAdminClient();
  const { error } = await admin.from("audit_logs").insert({
    case_id: input.case_id ?? null,
    decision_id: input.decision_id ?? null,
    event_type: input.event_type,
    event_description: input.event_description,
    actor_id: input.actor_id ?? null,
    metadata: input.metadata ?? {},
  });

  if (error) {
    throw new AppError("DATABASE_ERROR", "Failed to record audit log.", 500);
  }
}

export async function listAuditLogsByCaseId(caseId: string): Promise<AuditEvent[]> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("audit_logs")
    .select("*")
    .eq("case_id", caseId)
    .order("created_at", { ascending: true });

  if (error) {
    throw new AppError("DATABASE_ERROR", "Failed to load audit logs.", 500);
  }
  return (data ?? []) as AuditEvent[];
}

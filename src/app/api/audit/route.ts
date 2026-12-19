import { NextResponse } from "next/server";
import { requirePermission } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { AppError, toErrorResponse } from "@/lib/errors/app-error";

export interface EnrichedAuditLog {
  id: string;
  case_id: string | null;
  case_reference: string | null;
  customer_reference: string | null;
  decision_id: string | null;
  event_type: string;
  event_description: string;
  actor_id: string | null;
  actor_label: string;
  metadata: Record<string, unknown>;
  created_at: string;
}

export async function queryFilteredAuditLogs(params: {
  search?: string;
  eventType?: string;
  actor?: string;
  from?: string;
  to?: string;
  limit: number;
  offset: number;
}): Promise<{ logs: EnrichedAuditLog[]; total: number }> {
  const supabase = await createSupabaseServerClient();

  // Fetch recent audit logs and enrich with case_reference and actor display name
  let query = supabase
    .from("audit_logs")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(1000);

  if (params.eventType) query = query.eq("event_type", params.eventType);
  if (params.actor === "system") query = query.is("actor_id", null);
  if (params.actor === "user") query = query.not("actor_id", "is", null);
  if (params.from) query = query.gte("created_at", new Date(params.from).toISOString());
  if (params.to) {
    const end = new Date(params.to);
    end.setHours(23, 59, 59, 999);
    query = query.lte("created_at", end.toISOString());
  }

  const { data: rawLogs, error } = await query;
  if (error) {
    throw new AppError("DATABASE_ERROR", "Failed to load audit logs.", 500);
  }

  const logs = rawLogs ?? [];
  const caseIds = Array.from(
    new Set(logs.map((l) => l.case_id).filter((v): v is string => Boolean(v))),
  );
  const actorIds = Array.from(
    new Set(logs.map((l) => l.actor_id).filter((v): v is string => Boolean(v))),
  );

  const [{ data: casesData }, { data: profilesData }] = await Promise.all([
    caseIds.length > 0
      ? supabase
          .from("cases")
          .select("id, case_reference, customer_reference")
          .in("id", caseIds)
      : Promise.resolve({ data: [] }),
    actorIds.length > 0
      ? supabase.from("profiles").select("id, full_name, role").in("id", actorIds)
      : Promise.resolve({ data: [] }),
  ]);

  const caseMap = new Map((casesData ?? []).map((c) => [c.id as string, c]));
  const profileMap = new Map((profilesData ?? []).map((p) => [p.id as string, p]));

  let enriched: EnrichedAuditLog[] = logs.map((l) => {
    const c = l.case_id ? caseMap.get(l.case_id as string) : undefined;
    const p = l.actor_id ? profileMap.get(l.actor_id as string) : undefined;
    const actorLabel = p
      ? `${p.full_name || "User"} (${String(p.role).toUpperCase()})`
      : l.actor_id
        ? "Authenticated User"
        : "System";

    return {
      id: l.id as string,
      case_id: (l.case_id as string | null) ?? null,
      case_reference: (c?.case_reference as string | undefined) ?? null,
      customer_reference: (c?.customer_reference as string | undefined) ?? null,
      decision_id: (l.decision_id as string | null) ?? null,
      event_type: l.event_type as string,
      event_description: l.event_description as string,
      actor_id: (l.actor_id as string | null) ?? null,
      actor_label: actorLabel,
      metadata: (l.metadata as Record<string, unknown>) ?? {},
      created_at: l.created_at as string,
    };
  });

  if (params.search) {
    const q = params.search.toLowerCase();
    enriched = enriched.filter(
      (l) =>
        (l.case_reference?.toLowerCase().includes(q) ?? false) ||
        (l.customer_reference?.toLowerCase().includes(q) ?? false) ||
        (l.case_id?.toLowerCase().includes(q) ?? false) ||
        l.event_description.toLowerCase().includes(q) ||
        l.event_type.toLowerCase().includes(q),
    );
  }

  return {
    logs: enriched.slice(params.offset, params.offset + params.limit),
    total: enriched.length,
  };
}

export async function GET(request: Request) {
  try {
    await requirePermission("audit:read");
    const { searchParams } = new URL(request.url);
    const search = searchParams.get("search")?.trim() || undefined;
    const eventType = searchParams.get("event_type")?.trim() || undefined;
    const actor = searchParams.get("actor")?.trim() || undefined;
    const from = searchParams.get("from")?.trim() || undefined;
    const to = searchParams.get("to")?.trim() || undefined;
    const limit = Math.min(Math.max(Number(searchParams.get("limit") ?? 20) || 20, 1), 100);
    const offset = Math.max(Number(searchParams.get("offset") ?? 0) || 0, 0);

    const { logs, total } = await queryFilteredAuditLogs({
      search,
      eventType,
      actor,
      from,
      to,
      limit,
      offset,
    });

    return NextResponse.json({ success: true, audit_logs: logs, total });
  } catch (err) {
    const res = toErrorResponse(err);
    return NextResponse.json(res.body, { status: res.status });
  }
}

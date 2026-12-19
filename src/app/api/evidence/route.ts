import { NextResponse } from "next/server";
import { z } from "zod";
import { requirePermission } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { AppError, toErrorResponse } from "@/lib/errors/app-error";
import {
  EvidenceAuthorityLevelSchema,
  EvidenceSourceTypeSchema,
  EvidenceStatusSchema,
} from "@/lib/validation/common.schema";
import { appendAuditEvent } from "@/repositories/audit.repository";

const CreateEvidenceSchema = z.object({
  evidence_code: z.string().trim().min(1, "Evidence code is required").max(100),
  case_id: z.string().uuid().nullable().optional(),
  source_type: EvidenceSourceTypeSchema,
  source_reference: z.string().max(200).nullable().optional(),
  title: z.string().trim().min(1, "Title is required").max(200),
  content: z.string().trim().min(1, "Content is required").max(10000),
  authority_level: EvidenceAuthorityLevelSchema,
  verification_status: EvidenceStatusSchema.optional(),
  effective_from: z.string().datetime().nullable().optional(),
  effective_until: z.string().datetime().nullable().optional(),
  metadata: z.record(z.string(), z.unknown()).optional(),
});

export async function GET(request: Request) {
  try {
    await requirePermission("evidence:read");
    const { searchParams } = new URL(request.url);
    const rawStatus = searchParams.get("status");
    const rawSource = searchParams.get("source_type");
    const search = searchParams.get("search")?.trim() || undefined;
    const limit = Math.min(Math.max(Number(searchParams.get("limit") ?? 50) || 50, 1), 200);
    const offset = Math.max(Number(searchParams.get("offset") ?? 0) || 0, 0);

    const statusParsed = rawStatus ? EvidenceStatusSchema.safeParse(rawStatus) : null;
    if (statusParsed && !statusParsed.success) {
      return NextResponse.json(
        { success: false, error: { code: "VALIDATION_ERROR", message: "Invalid status filter." } },
        { status: 400 },
      );
    }

    const sourceParsed = rawSource ? EvidenceSourceTypeSchema.safeParse(rawSource) : null;
    if (sourceParsed && !sourceParsed.success) {
      return NextResponse.json(
        { success: false, error: { code: "VALIDATION_ERROR", message: "Invalid source_type filter." } },
        { status: 400 },
      );
    }

    const supabase = await createSupabaseServerClient();
    let query = supabase
      .from("evidence_records")
      .select("*", { count: "exact" })
      .order("created_at", { ascending: false })
      .range(offset, offset + limit - 1);

    if (statusParsed?.success) query = query.eq("verification_status", statusParsed.data);
    if (sourceParsed?.success) query = query.eq("source_type", sourceParsed.data);
    if (search) {
      query = query.or(`evidence_code.ilike.%${search}%,title.ilike.%${search}%`);
    }

    const { data, count, error } = await query;
    if (error) {
      throw new AppError("DATABASE_ERROR", "Failed to load evidence records.", 500);
    }

    return NextResponse.json({
      success: true,
      evidence: data ?? [],
      total: count ?? (data ?? []).length,
    });
  } catch (err) {
    const res = toErrorResponse(err);
    return NextResponse.json(res.body, { status: res.status });
  }
}

export async function POST(request: Request) {
  try {
    const user = await requirePermission("evidence:verify");
    const body = await request.json();
    const parsed = CreateEvidenceSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          error: {
            code: "VALIDATION_ERROR",
            message: parsed.error.issues[0]?.message ?? "Invalid evidence input.",
          },
        },
        { status: 400 },
      );
    }

    if (parsed.data.effective_from && parsed.data.effective_until) {
      if (new Date(parsed.data.effective_until) <= new Date(parsed.data.effective_from)) {
        return NextResponse.json(
          {
            success: false,
            error: {
              code: "VALIDATION_ERROR",
              message: "effective_until must be after effective_from.",
            },
          },
          { status: 400 },
        );
      }
    }

    const supabase = await createSupabaseServerClient();
    const { data: existing } = await supabase
      .from("evidence_records")
      .select("id")
      .eq("evidence_code", parsed.data.evidence_code)
      .maybeSingle();

    if (existing) {
      return NextResponse.json(
        {
          success: false,
          error: {
            code: "CONFLICT_ERROR",
            message: `Evidence code "${parsed.data.evidence_code}" already exists.`,
          },
        },
        { status: 409 },
      );
    }

    const { data: created, error } = await supabase
      .from("evidence_records")
      .insert({
        ...parsed.data,
        verification_status: parsed.data.verification_status ?? "unverified",
        metadata: parsed.data.metadata ?? {},
      })
      .select("*")
      .single();

    if (error || !created) {
      throw new AppError("DATABASE_ERROR", "Failed to create evidence record.", 500);
    }

    await appendAuditEvent({
      case_id: created.case_id ?? null,
      event_type: "evidence_created",
      event_description: `Evidence ${created.evidence_code} created by ${user.email} (${created.verification_status}).`,
      actor_id: user.id,
      metadata: { evidence_id: created.id, evidence_code: created.evidence_code },
    });

    return NextResponse.json({ success: true, evidence: created }, { status: 201 });
  } catch (err) {
    const res = toErrorResponse(err);
    return NextResponse.json(res.body, { status: res.status });
  }
}

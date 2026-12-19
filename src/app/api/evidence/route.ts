import { NextResponse } from "next/server";
import { z } from "zod";
import { requirePermission } from "@/lib/auth/session";
import { toErrorResponse } from "@/lib/errors/app-error";
import {
  EvidenceAuthorityLevelSchema,
  EvidenceSourceTypeSchema,
  EvidenceStatusSchema,
} from "@/lib/validation/common.schema";
import { createEvidence, listEvidence } from "@/repositories/evidence.repository";

const CreateEvidenceSchema = z.object({
  evidence_code: z.string().trim().min(1).max(100),
  case_id: z.string().uuid().nullable().optional(),
  source_type: EvidenceSourceTypeSchema,
  source_reference: z.string().max(200).nullable().optional(),
  title: z.string().trim().min(1).max(200),
  content: z.string().trim().min(1).max(10000),
  authority_level: EvidenceAuthorityLevelSchema,
  metadata: z.record(z.string(), z.unknown()).optional(),
});

export async function GET(request: Request) {
  try {
    await requirePermission("evidence:read");
    const { searchParams } = new URL(request.url);
    const rawStatus = searchParams.get("status");
    const rawSource = searchParams.get("source_type");
    const search = searchParams.get("search") ?? undefined;

    const status = rawStatus ? EvidenceStatusSchema.parse(rawStatus) : undefined;
    const source_type = rawSource ? EvidenceSourceTypeSchema.parse(rawSource) : undefined;

    const evidence = await listEvidence({ status, source_type, search });
    return NextResponse.json({ success: true, evidence });
  } catch (err) {
    const res = toErrorResponse(err);
    return NextResponse.json(res.body, { status: res.status });
  }
}

export async function POST(request: Request) {
  try {
    const user = await requirePermission("evidence:create");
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

    // Never trust client-supplied verification status on creation;
    // only admins can verify evidence separately via PATCH /api/evidence/[id].
    const created = await createEvidence({
      ...parsed.data,
      verification_status: user.role === "admin" ? "verified" : "unverified",
    });

    return NextResponse.json({ success: true, evidence: created }, { status: 201 });
  } catch (err) {
    const res = toErrorResponse(err);
    return NextResponse.json(res.body, { status: res.status });
  }
}

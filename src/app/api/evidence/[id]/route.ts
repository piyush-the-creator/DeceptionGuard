import { NextResponse } from "next/server";
import { z } from "zod";
import { requirePermission } from "@/lib/auth/session";
import { AppError, toErrorResponse } from "@/lib/errors/app-error";
import { EvidenceStatusSchema } from "@/lib/validation/common.schema";
import {
  getEvidenceByCodesOrIds,
  updateEvidenceVerification,
} from "@/repositories/evidence.repository";

const UpdateEvidenceSchema = z.object({
  verification_status: EvidenceStatusSchema,
});

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    await requirePermission("evidence:read");
    const { id } = await context.params;
    const records = await getEvidenceByCodesOrIds([id]);
    if (records.length === 0) {
      throw new AppError("RESOURCE_NOT_FOUND", "Evidence record not found.", 404);
    }
    return NextResponse.json({ success: true, evidence: records[0] });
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
    await requirePermission("evidence:verify");
    const { id } = await context.params;
    const body = await request.json();
    const parsed = UpdateEvidenceSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          error: {
            code: "VALIDATION_ERROR",
            message: parsed.error.issues[0]?.message ?? "Invalid evidence update.",
          },
        },
        { status: 400 },
      );
    }

    const updated = await updateEvidenceVerification(id, parsed.data.verification_status);
    return NextResponse.json({ success: true, evidence: updated });
  } catch (err) {
    const res = toErrorResponse(err);
    return NextResponse.json(res.body, { status: res.status });
  }
}

import { NextResponse } from "next/server";
import { z } from "zod";
import { requirePermission } from "@/lib/auth/session";
import { AppError, toErrorResponse } from "@/lib/errors/app-error";
import { CaseStatusSchema } from "@/lib/validation/common.schema";
import { getCaseByIdOrRef, updateCaseStatus } from "@/repositories/case.repository";

const UpdateCaseSchema = z.object({
  status: CaseStatusSchema,
});

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    await requirePermission("cases:read");
    const { id } = await context.params;
    const found = await getCaseByIdOrRef(id);
    if (!found) {
      throw new AppError("RESOURCE_NOT_FOUND", "Case not found.", 404);
    }
    return NextResponse.json({ success: true, case: found });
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
    await requirePermission("cases:review");
    const { id } = await context.params;
    const body = await request.json();
    const parsed = UpdateCaseSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          error: {
            code: "VALIDATION_ERROR",
            message: parsed.error.issues[0]?.message ?? "Invalid case update.",
          },
        },
        { status: 400 },
      );
    }

    const found = await getCaseByIdOrRef(id);
    if (!found) {
      throw new AppError("RESOURCE_NOT_FOUND", "Case not found.", 404);
    }

    const updated = await updateCaseStatus(found.id, parsed.data.status);
    return NextResponse.json({ success: true, case: updated });
  } catch (err) {
    const res = toErrorResponse(err);
    return NextResponse.json(res.body, { status: res.status });
  }
}

import { NextResponse } from "next/server";
import { z } from "zod";
import { requirePermission } from "@/lib/auth/session";
import { toErrorResponse } from "@/lib/errors/app-error";
import { ExceptionStatusSchema } from "@/lib/validation/common.schema";
import { updateExceptionStatus } from "@/repositories/exception.repository";

const UpdateExceptionSchema = z.object({
  status: ExceptionStatusSchema,
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    await requirePermission("exceptions:manage");
    const { id } = await context.params;
    const body = await request.json();
    const parsed = UpdateExceptionSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          error: {
            code: "VALIDATION_ERROR",
            message: parsed.error.issues[0]?.message ?? "Invalid exception update.",
          },
        },
        { status: 400 },
      );
    }

    const updated = await updateExceptionStatus(id, parsed.data.status);
    return NextResponse.json({ success: true, exception: updated });
  } catch (err) {
    const res = toErrorResponse(err);
    return NextResponse.json(res.body, { status: res.status });
  }
}

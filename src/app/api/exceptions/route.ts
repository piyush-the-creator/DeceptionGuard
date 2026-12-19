import { NextResponse } from "next/server";
import { z } from "zod";
import { requirePermission } from "@/lib/auth/session";
import { toErrorResponse } from "@/lib/errors/app-error";
import { ExceptionStatusSchema } from "@/lib/validation/common.schema";
import { createException, listExceptions } from "@/repositories/exception.repository";

const CreateExceptionSchema = z.object({
  exception_code: z.string().trim().min(1).max(100),
  case_id: z.string().uuid().nullable().optional(),
  transaction_reference: z.string().max(100).nullable().optional(),
  approved_by: z.string().trim().min(1).max(120),
  approval_authority: z.string().trim().min(1).max(100),
  status: ExceptionStatusSchema.default("pending"),
  effective_from: z.string().datetime(),
  effective_until: z.string().datetime(),
  supporting_evidence_id: z.string().uuid().nullable().optional(),
});

export async function GET(request: Request) {
  try {
    await requirePermission("exceptions:read");
    const { searchParams } = new URL(request.url);
    const caseId = searchParams.get("case_id") ?? undefined;
    const exceptions = await listExceptions(caseId);
    return NextResponse.json({ success: true, exceptions });
  } catch (err) {
    const res = toErrorResponse(err);
    return NextResponse.json(res.body, { status: res.status });
  }
}

export async function POST(request: Request) {
  try {
    await requirePermission("exceptions:manage");
    const body = await request.json();
    const parsed = CreateExceptionSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          error: {
            code: "VALIDATION_ERROR",
            message: parsed.error.issues[0]?.message ?? "Invalid exception input.",
          },
        },
        { status: 400 },
      );
    }

    const created = await createException(parsed.data);
    return NextResponse.json({ success: true, exception: created }, { status: 201 });
  } catch (err) {
    const res = toErrorResponse(err);
    return NextResponse.json(res.body, { status: res.status });
  }
}

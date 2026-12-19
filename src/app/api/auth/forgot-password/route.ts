import { NextResponse } from "next/server";
import { z } from "zod";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { checkRateLimit } from "@/lib/validation/rate-limit";
import { toErrorResponse } from "@/lib/errors/app-error";

const ForgotPasswordSchema = z.object({
  email: z.string().trim().email("Please enter a valid email address."),
});

const GENERIC_SUCCESS_MESSAGE =
  "If an account exists for that email, a reset link has been sent.";

export async function POST(request: Request) {
  try {
    const ip = request.headers.get("x-forwarded-for") ?? "auth-anon";
    checkRateLimit(`auth:forgot:${ip}`, 5, 60_000);

    const body = await request.json();
    const parsed = ForgotPasswordSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          error: {
            code: "VALIDATION_ERROR",
            message: parsed.error.issues[0]?.message ?? "Invalid email address.",
          },
        },
        { status: 400 },
      );
    }

    const { origin } = new URL(request.url);
    const supabase = await createSupabaseServerClient();

    // Always return the same generic response regardless of whether the email exists
    await supabase.auth.resetPasswordForEmail(parsed.data.email, {
      redirectTo: `${origin}/api/auth/callback?next=/reset-password`,
    });

    return NextResponse.json({
      success: true,
      message: GENERIC_SUCCESS_MESSAGE,
    });
  } catch (err) {
    const res = toErrorResponse(err);
    return NextResponse.json(res.body, { status: res.status });
  }
}

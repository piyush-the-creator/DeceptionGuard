import { NextResponse } from "next/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

export async function GET() {
  try {
    const supabase = createSupabaseAdminClient();
    const { error } = await supabase.from("policies").select("id").limit(1);

    if (error) {
      return NextResponse.json(
        {
          ok: false,
          connected: false,
          message: `Supabase query failed: ${error.message}`,
        },
        { status: 503 },
      );
    }

    return NextResponse.json({
      ok: true,
      connected: true,
      message: "Supabase PostgreSQL connection and schema verified.",
    });
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        connected: false,
        message:
          err instanceof Error
            ? err.message
            : "Supabase environment variables are not configured.",
      },
      { status: 503 },
    );
  }
}

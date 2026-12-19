import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";

function getSafeRedirectPath(nextParam: string | null): string {
  if (!nextParam || !nextParam.startsWith("/") || nextParam.startsWith("//")) {
    return "/dashboard";
  }
  return nextParam;
}

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const errorCode = searchParams.get("error_code");
  const oauthError = searchParams.get("error");
  const nextPath = getSafeRedirectPath(searchParams.get("next"));
  const nextQuery = nextPath !== "/dashboard" ? `&next=${encodeURIComponent(nextPath)}` : "";

  if (errorCode === "bad_oauth_state" || oauthError) {
    const mapped = errorCode === "bad_oauth_state" ? "oauth_expired" : "oauth_failed";
    return NextResponse.redirect(`${origin}/login?error=${mapped}${nextQuery}`);
  }

  if (!code) {
    return NextResponse.redirect(`${origin}/login?error=oauth_missing_code${nextQuery}`);
  }

  try {
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);

    if (error) {
      return NextResponse.redirect(`${origin}/login?error=oauth_failed${nextQuery}`);
    }

    return NextResponse.redirect(`${origin}${nextPath}`);
  } catch {
    return NextResponse.redirect(`${origin}/login?error=oauth_failed${nextQuery}`);
  }
}

import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

const PROTECTED_PREFIXES = [
  "/dashboard",
  "/cases",
  "/evaluate",
  "/evidence",
  "/policies",
  "/exceptions",
  "/simulations",
  "/scenarios",
  "/audit",
  "/settings",
];

function isProtectedPath(pathname: string): boolean {
  return PROTECTED_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );
}

/**
 * Refreshes the Supabase auth session on incoming requests and redirects
 * unauthenticated users away from protected dashboard routes.
 */
export async function updateSession(request: NextRequest) {
  // Catch OAuth state expiry or provider errors redirected to Site URL (/) and send cleanly to /login
  const errorCode = request.nextUrl.searchParams.get("error_code");
  const oauthError = request.nextUrl.searchParams.get("error");
  if (
    request.nextUrl.pathname === "/" &&
    (errorCode === "bad_oauth_state" || oauthError)
  ) {
    const loginUrl = request.nextUrl.clone();
    loginUrl.pathname = "/login";
    const nextParam = request.nextUrl.searchParams.get("next");
    loginUrl.search = "";
    loginUrl.searchParams.set(
      "error",
      errorCode === "bad_oauth_state" ? "oauth_expired" : "oauth_failed",
    );
    if (nextParam && nextParam.startsWith("/") && !nextParam.startsWith("//")) {
      loginUrl.searchParams.set("next", nextParam);
    }
    return NextResponse.redirect(loginUrl);
  }

  let supabaseResponse = NextResponse.next({ request });

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!url || !anonKey) {
    return supabaseResponse;
  }

  const supabase = createServerClient(url, anonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        supabaseResponse = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) =>
          supabaseResponse.cookies.set(name, value, options),
        );
      },
    },
  });

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user && isProtectedPath(request.nextUrl.pathname)) {
    const loginUrl = request.nextUrl.clone();
    loginUrl.pathname = "/login";
    loginUrl.searchParams.set("next", request.nextUrl.pathname);
    return NextResponse.redirect(loginUrl);
  }

  return supabaseResponse;
}

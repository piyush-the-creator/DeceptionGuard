"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Eye, EyeOff, Loader2, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { OAuthButtons } from "@/components/auth/oauth-buttons";
import { PublicFooter } from "@/components/layout/public-footer";
import { useFetchData } from "@/lib/hooks/use-fetch-data";

const FRIENDLY_AUTH_ERRORS: Record<string, string> = {
  oauth_expired: "That sign-in attempt expired. Please try signing in again.",
  oauth_missing_code: "Sign-in was cancelled or incomplete. Please try again.",
  oauth_failed: "Sign-in could not be completed. Please try again.",
};

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const rawNext = searchParams.get("next");
  const nextPath =
    rawNext && rawNext.startsWith("/") && !rawNext.startsWith("//")
      ? rawNext
      : "/dashboard";
  const urlErrorKey = searchParams.get("error");
  const urlErrorMessage = urlErrorKey ? FRIENDLY_AUTH_ERRORS[urlErrorKey] ?? null : null;

  const { data: meData, loading: checkingAuth, reload: reloadMe } = useFetchData<{
    user?: { email: string; full_name: string };
  }>("/api/auth/me");

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const displayedError = error ?? urlErrorMessage;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();

      if (!res.ok) {
        setError(data?.error?.message ?? "Unable to sign in.");
        return;
      }

      router.push(nextPath);
      router.refresh();
    } catch {
      setError("Network error while signing in. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  async function handleSignOut() {
    await fetch("/api/auth/logout", { method: "POST" });
    reloadMe();
    router.refresh();
  }

  if (checkingAuth) {
    return (
      <Card className="w-full max-w-md">
        <CardContent className="flex items-center justify-center py-12 text-sm text-slate-600">
          <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" />
          Checking session...
        </CardContent>
      </Card>
    );
  }

  if (meData?.user) {
    return (
      <Card className="w-full max-w-md">
        <CardHeader className="text-center">
          <div className="mx-auto mb-2 flex h-10 w-10 items-center justify-center rounded-lg bg-blue-950 text-white">
            <ShieldCheck className="h-5 w-5" aria-hidden="true" />
          </div>
          <CardTitle className="text-xl">You&apos;re already signed in</CardTitle>
          <CardDescription>
            Signed in as <span className="font-medium text-slate-800">{meData.user.email}</span>
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <Link href={nextPath} className="block">
            <Button className="w-full bg-blue-950 text-white hover:bg-blue-900">
              Open Dashboard
            </Button>
          </Link>
          <Button variant="outline" className="w-full" onClick={handleSignOut}>
            Sign out and switch account
          </Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="w-full max-w-md">
      <CardHeader className="text-center">
        <div className="mx-auto mb-2 flex h-10 w-10 items-center justify-center rounded-lg bg-blue-950 text-white">
          <ShieldCheck className="h-5 w-5" aria-hidden="true" />
        </div>
        <CardTitle className="text-xl">Sign in to DeceptionGuard</CardTitle>
        <CardDescription>
          Evidence-driven verification and decision intelligence
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <OAuthButtons nextPath={nextPath} />
        <form onSubmit={handleSubmit} className="space-y-4">
          {displayedError ? (
            <div
              role="alert"
              className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800"
            >
              {displayedError}
            </div>
          ) : null}

          <div className="space-y-1.5">
            <label htmlFor="email" className="text-sm font-medium text-slate-700">
              Email address
            </label>
            <Input
              id="email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="analyst@company.com"
            />
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label htmlFor="password" className="text-sm font-medium text-slate-700">
                Password
              </label>
              <Link
                href="/forgot-password"
                className="text-xs font-medium text-blue-950 hover:underline"
              >
                Forgot password?
              </Link>
            </div>
            <div className="relative">
              <Input
                id="password"
                type={showPassword ? "text" : "password"}
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                className="absolute inset-y-0 right-0 flex min-w-11 items-center justify-center text-slate-600 hover:text-slate-900"
                aria-label={showPassword ? "Hide password" : "Show password"}
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          <Button
            type="submit"
            disabled={loading}
            className="w-full bg-blue-950 text-white hover:bg-blue-900"
          >
            {loading ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" />
                Signing in...
              </>
            ) : (
              "Sign In"
            )}
          </Button>
        </form>

        <p className="mt-4 text-center text-sm text-slate-600">
          Need an account?{" "}
          <Link href="/signup" className="font-medium text-blue-950 hover:underline">
            Create account
          </Link>
        </p>
      </CardContent>
    </Card>
  );
}

export default function LoginPage() {
  return (
    <div className="flex min-h-dvh flex-col bg-slate-50">
      <div className="flex flex-1 items-center justify-center px-4 py-10">
        <Suspense fallback={<div className="text-sm text-slate-600">Loading sign-in...</div>}>
          <LoginForm />
        </Suspense>
      </div>
      <PublicFooter />
    </div>
  );
}

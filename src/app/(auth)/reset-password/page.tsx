"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Loader2, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { PublicFooter } from "@/components/layout/public-footer";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

export default function ResetPasswordPage() {
  const router = useRouter();
  const [checkingSession, setCheckingSession] = useState(true);
  const [sessionValid, setSessionValid] = useState(false);
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  useEffect(() => {
    let active = true;
    const supabase = createSupabaseBrowserClient();
    supabase.auth
      .getUser()
      .then(({ data, error: userErr }) => {
        if (!active) return;
        setSessionValid(Boolean(data.user) && !userErr);
      })
      .catch(() => {
        if (active) setSessionValid(false);
      })
      .finally(() => {
        if (active) setCheckingSession(false);
      });
    return () => {
      active = false;
    };
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (password.length < 8) {
      setError("Password must be at least 8 characters.");
      return;
    }
    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setLoading(true);
    try {
      const supabase = createSupabaseBrowserClient();
      const { error: updateErr } = await supabase.auth.updateUser({ password });
      if (updateErr) {
        setError(updateErr.message);
        return;
      }
      setSuccess(true);
      await supabase.auth.signOut();
      setTimeout(() => {
        router.push("/login");
      }, 1500);
    } catch {
      setError("Unable to update password. Please request a new reset link.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex min-h-screen flex-col bg-slate-50">
      <div className="flex flex-1 items-center justify-center px-4 py-10">
        <Card className="w-full max-w-md">
        <CardHeader className="text-center">
          <div className="mx-auto mb-2 flex h-10 w-10 items-center justify-center rounded-lg bg-blue-950 text-white">
            <ShieldCheck className="h-5 w-5" aria-hidden="true" />
          </div>
          <CardTitle className="text-xl">Set new password</CardTitle>
          <CardDescription>Choose a strong password (minimum 8 characters)</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {checkingSession ? (
            <div className="flex items-center justify-center py-6 text-sm text-slate-500">
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              Verifying reset link...
            </div>
          ) : !sessionValid ? (
            <div className="space-y-4 text-center">
              <div className="rounded-md border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
                This password reset link is invalid or has expired.
              </div>
              <Link href="/forgot-password">
                <Button variant="outline" className="w-full">
                  Request a New Reset Link
                </Button>
              </Link>
            </div>
          ) : success ? (
            <div className="space-y-3 text-center">
              <div className="rounded-md border border-green-200 bg-green-50 p-3 text-sm text-green-900">
                Password updated successfully. Redirecting to Sign In...
              </div>
              <Link href="/login">
                <Button className="w-full bg-blue-950 text-white hover:bg-blue-900">
                  Go to Sign In
                </Button>
              </Link>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              {error ? (
                <div
                  role="alert"
                  className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800"
                >
                  {error}
                </div>
              ) : null}

              <div className="space-y-1.5">
                <label htmlFor="new_password" className="text-sm font-medium text-slate-700">
                  New Password (min 8 characters)
                </label>
                <Input
                  id="new_password"
                  type="password"
                  minLength={8}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="confirm_password" className="text-sm font-medium text-slate-700">
                  Confirm Password
                </label>
                <Input
                  id="confirm_password"
                  type="password"
                  minLength={8}
                  required
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="••••••••"
                />
              </div>

              <Button
                type="submit"
                disabled={loading}
                className="w-full bg-blue-950 text-white hover:bg-blue-900"
              >
                {loading ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" />
                    Updating password...
                  </>
                ) : (
                  "Update Password"
                )}
              </Button>
            </form>
          )}
        </CardContent>
      </Card>
      </div>
      <PublicFooter />
    </div>
  );
}

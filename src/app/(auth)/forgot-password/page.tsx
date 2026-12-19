"use client";

import { useState } from "react";
import Link from "next/link";
import { Loader2, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { PublicFooter } from "@/components/layout/public-footer";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submittedMessage, setSubmittedMessage] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmittedMessage(null);
    setLoading(true);

    try {
      const res = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json?.error?.message ?? "Unable to process reset request.");
        return;
      }
      setSubmittedMessage(
        json.message ?? "If an account exists for that email, a reset link has been sent.",
      );
    } catch {
      setError("Network error. Please try again.");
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
          <CardTitle className="text-xl">Reset your password</CardTitle>
          <CardDescription>
            Enter the email address associated with your account
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {submittedMessage ? (
            <div className="space-y-3 rounded-md border border-green-200 bg-green-50 p-4 text-sm text-green-900">
              <p>{submittedMessage}</p>
              <p className="text-xs text-green-800">
                Note: If you originally signed in with Google or GitHub, use the Google or GitHub
                button on the Sign In page.
              </p>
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
                <label htmlFor="reset_email" className="text-sm font-medium text-slate-700">
                  Email address
                </label>
                <Input
                  id="reset_email"
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="analyst@company.com"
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
                    Sending reset link...
                  </>
                ) : (
                  "Send Reset Link"
                )}
              </Button>
            </form>
          )}

          <p className="text-center text-sm text-slate-600">
            Remembered your password?{" "}
            <Link href="/login" className="font-medium text-blue-950 hover:underline">
              Back to Sign In
            </Link>
          </p>
        </CardContent>
      </Card>
      </div>
      <PublicFooter />
    </div>
  );
}

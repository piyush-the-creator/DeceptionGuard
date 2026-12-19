"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Loader2, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { OAuthButtons } from "@/components/auth/oauth-buttons";
import { PublicFooter } from "@/components/layout/public-footer";
import { useFetchData } from "@/lib/hooks/use-fetch-data";

export default function SignupPage() {
  const router = useRouter();
  const { data: meData, loading: checkingAuth, reload: reloadMe } = useFetchData<{
    user?: { email: string };
  }>("/api/auth/me");

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const res = await fetch("/api/auth/signup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ full_name: fullName, email, password }),
      });
      const data = await res.json();

      if (!res.ok) {
        setError(data?.error?.message ?? "Unable to create account.");
        return;
      }

      router.push("/login");
    } catch {
      setError("Network error while creating account.");
    } finally {
      setLoading(false);
    }
  }

  async function handleSignOut() {
    await fetch("/api/auth/logout", { method: "POST" });
    reloadMe();
    router.refresh();
  }

  return (
    <div className="flex min-h-screen flex-col bg-slate-50">
      <div className="flex flex-1 items-center justify-center px-4 py-10">
        {checkingAuth ? (
          <Card className="w-full max-w-md">
            <CardContent className="flex items-center justify-center py-12 text-sm text-slate-600">
              <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" />
              Checking session...
            </CardContent>
          </Card>
        ) : meData?.user ? (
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
              <Link href="/dashboard" className="block">
                <Button className="w-full bg-blue-950 text-white hover:bg-blue-900">
                  Open Dashboard
                </Button>
              </Link>
              <Button variant="outline" className="w-full" onClick={handleSignOut}>
                Sign out and create a new account
              </Button>
            </CardContent>
          </Card>
        ) : (
          <Card className="w-full max-w-md">
            <CardHeader className="text-center">
              <div className="mx-auto mb-2 flex h-10 w-10 items-center justify-center rounded-lg bg-blue-950 text-white">
                <ShieldCheck className="h-5 w-5" aria-hidden="true" />
              </div>
              <CardTitle className="text-xl">Create DeceptionGuard Account</CardTitle>
              <CardDescription>New accounts start with read-only Viewer role</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <OAuthButtons />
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
                  <label htmlFor="full_name" className="text-sm font-medium text-slate-700">
                    Full Name
                  </label>
                  <Input
                    id="full_name"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Alex Rivera"
                  />
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="email" className="text-sm font-medium text-slate-700">
                    Email address
                  </label>
                  <Input
                    id="email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="alex@company.com"
                  />
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="password" className="text-sm font-medium text-slate-700">
                    Password (min 8 characters)
                  </label>
                  <Input
                    id="password"
                    type="password"
                    minLength={8}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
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
                      Creating account...
                    </>
                  ) : (
                    "Create Account"
                  )}
                </Button>
              </form>

              <p className="mt-4 text-center text-sm text-slate-600">
                Already have an account?{" "}
                <Link href="/login" className="font-medium text-blue-950 hover:underline">
                  Sign in
                </Link>
              </p>
            </CardContent>
          </Card>
        )}
      </div>
      <PublicFooter />
    </div>
  );
}

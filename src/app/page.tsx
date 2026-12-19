import { Suspense } from "react";
import Link from "next/link";
import { ShieldCheck, FileCheck2, Scale, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { PublicFooter } from "@/components/layout/public-footer";
import { getCurrentUser } from "@/lib/auth/session";

async function AuthNavActions() {
  let isAuthenticated = false;
  try {
    isAuthenticated = Boolean(await getCurrentUser());
  } catch {
    isAuthenticated = false;
  }

  return (
    <div className="flex flex-wrap items-center gap-3">
      <Link href="/portal">
        <Button variant="outline" size="sm">
          Customer Portal
        </Button>
      </Link>
      {isAuthenticated ? (
        <Link href="/dashboard">
          <Button size="sm" className="bg-blue-950 text-white hover:bg-blue-900">
            Open Dashboard
          </Button>
        </Link>
      ) : (
        <Link href="/login">
          <Button size="sm" className="bg-blue-950 text-white hover:bg-blue-900">
            Sign In
          </Button>
        </Link>
      )}
    </div>
  );
}

async function AuthHeroActions() {
  let isAuthenticated = false;
  try {
    isAuthenticated = Boolean(await getCurrentUser());
  } catch {
    isAuthenticated = false;
  }

  return (
    <div className="mt-8 flex flex-wrap gap-3">
      {isAuthenticated ? (
        <Link href="/dashboard">
          <Button className="bg-blue-950 text-white hover:bg-blue-900">
            Open Dashboard
            <ArrowRight className="ml-2 h-4 w-4" aria-hidden="true" />
          </Button>
        </Link>
      ) : (
        <Link href="/login">
          <Button className="bg-blue-950 text-white hover:bg-blue-900">
            Staff Sign In
            <ArrowRight className="ml-2 h-4 w-4" aria-hidden="true" />
          </Button>
        </Link>
      )}
      <Link href="/portal">
        <Button variant="outline">Customer Request Portal</Button>
      </Link>
    </div>
  );
}

async function AuthAwareFooter() {
  let isAuthenticated = false;
  try {
    isAuthenticated = Boolean(await getCurrentUser());
  } catch {
    isAuthenticated = false;
  }
  return <PublicFooter isAuthenticated={isAuthenticated} />;
}

export default function HomePage() {
  return (
    <div className="flex min-h-dvh flex-col bg-slate-50 text-slate-900">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 sm:px-6 py-4">
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="h-6 w-6 text-blue-950" aria-hidden="true" />
            <span className="text-lg font-bold tracking-tight text-blue-950">
              DeceptionGuard
            </span>
          </div>
          <Suspense fallback={<div className="h-9 w-36" />}>
            <AuthNavActions />
          </Suspense>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 sm:px-6 py-10 sm:py-16">
        <div className="max-w-3xl">
          <p className="text-xs font-semibold uppercase tracking-widest text-blue-700">
            Evidence-Driven Decision Intelligence
          </p>
          <h1 className="mt-3 text-3xl sm:text-4xl font-bold tracking-tight text-slate-950">
            Decisions Based on Evidence, Not Persuasion.
          </h1>
          <p className="mt-4 text-base text-slate-600">
            DeceptionGuard separates natural-language customer claims from verified
            records, evaluates deterministic company policies, validates exceptions,
            and produces explainable, auditable outcomes.
          </p>
          <Suspense fallback={<div className="mt-8 h-10 w-64" />}>
            <AuthHeroActions />
          </Suspense>
        </div>

        <div className="mt-14 grid gap-6 md:grid-cols-3">
          <Card>
            <CardHeader>
              <FileCheck2 className="mb-2 h-5 w-5 text-blue-950" aria-hidden="true" />
              <CardTitle>Claim vs. Fact Separation</CardTitle>
            </CardHeader>
            <CardContent className="text-sm text-slate-600">
              AI extracts structured claims with verified=false. Authoritative
              records determine what is actually true.
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <Scale className="mb-2 h-5 w-5 text-blue-950" aria-hidden="true" />
              <CardTitle>Deterministic Policy Engine</CardTitle>
            </CardHeader>
            <CardContent className="text-sm text-slate-600">
              Reproducible rule evaluation, supersession resolution, and exception
              validation without LLM decision drift.
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <ShieldCheck className="mb-2 h-5 w-5 text-blue-950" aria-hidden="true" />
              <CardTitle>Uncertainty &amp; Conflict Safety</CardTitle>
            </CardHeader>
            <CardContent className="text-sm text-slate-600">
              Unavailable registers trigger information requests, and conflicting
              authoritative records escalate for human review.
            </CardContent>
          </Card>
        </div>
      </main>

      <Suspense fallback={<PublicFooter isAuthenticated={false} />}>
        <AuthAwareFooter />
      </Suspense>
    </div>
  );
}

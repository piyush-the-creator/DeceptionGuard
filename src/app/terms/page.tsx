import type { Metadata } from "next";
import Link from "next/link";
import { ShieldCheck } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { PublicFooter } from "@/components/layout/public-footer";

export const metadata: Metadata = {
  title: "Terms of Service — DeceptionGuard",
  description: "Terms governing use of the DeceptionGuard decision-support platform.",
};

export default function TermsPage() {
  return (
    <div className="flex min-h-dvh flex-col bg-slate-50 text-slate-900">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-4xl items-center justify-between px-4 sm:px-6 py-4">
          <Link href="/" className="flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-blue-950" aria-hidden="true" />
            <span className="font-bold text-blue-950">DeceptionGuard</span>
          </Link>
          <Link href="/login" className="text-sm font-medium text-blue-950 hover:underline">
            Staff Sign In
          </Link>
        </div>
      </header>

      <main className="mx-auto w-full max-w-4xl flex-1 px-4 sm:px-6 py-8 sm:py-10 space-y-6">
        <h1 className="text-3xl font-bold tracking-tight text-slate-950">Terms of Service</h1>
        <Card>
          <CardHeader>
            <CardTitle>Decision-Support Scope</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4 text-sm text-slate-700">
            <p>
              <strong>Provider:</strong> [OWNER TO CONFIRM: Legal entity name]
            </p>
            <p>
              DeceptionGuard is an evidence-verification and deterministic policy decision-support
              platform. It separates customer claims from verified records, evaluates versioned
              policies, validates registered exceptions, and maintains an append-only audit trail.
            </p>
            <p>
              Simulations run in isolation and do not modify real case records or execute financial
              transactions. Authorized human reviewers remain responsible for escalated decisions.
            </p>
            <p>
              <strong>Governing Law &amp; Jurisdiction:</strong> [OWNER TO CONFIRM: Governing law and
              jurisdiction].
            </p>
          </CardContent>
        </Card>
      </main>
      <PublicFooter />
    </div>
  );
}

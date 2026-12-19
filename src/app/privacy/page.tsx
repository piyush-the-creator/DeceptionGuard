import type { Metadata } from "next";
import Link from "next/link";
import { ShieldCheck } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { PublicFooter } from "@/components/layout/public-footer";

export const metadata: Metadata = {
  title: "Privacy Policy — DeceptionGuard",
  description: "How DeceptionGuard handles customer requests, evidence records, and audit logs.",
};

export default function PrivacyPage() {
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
        <h1 className="text-3xl font-bold tracking-tight text-slate-950">Privacy Policy</h1>
        <Card>
          <CardHeader>
            <CardTitle>Data Processed by DeceptionGuard</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4 text-sm text-slate-700">
            <p>
              <strong>Operating Entity:</strong> [OWNER TO CONFIRM: Legal entity name and address]
            </p>
            <p>
              When a case is submitted, DeceptionGuard stores the case reference, customer
              reference, category, customer statement, extracted claims, linked evidence records,
              deterministic decision outcome, and chronological audit events in Supabase PostgreSQL.
            </p>
            <p>
              Customer statements are sent server-side to the configured AI provider solely to extract
              structured claims. AI outputs cannot approve or reject requests.
            </p>
            <p>
              <strong>Data Retention:</strong> [OWNER TO CONFIRM: Case, evidence, and audit log
              retention period].
            </p>
            <p>
              <strong>Privacy Contact:</strong> [OWNER TO CONFIRM: Privacy contact email].
            </p>
          </CardContent>
        </Card>
      </main>
      <PublicFooter />
    </div>
  );
}

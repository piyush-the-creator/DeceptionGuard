import type { Metadata } from "next";
import Link from "next/link";
import { ShieldCheck } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { PublicFooter } from "@/components/layout/public-footer";

export const metadata: Metadata = {
  title: "Product & Pricing — DeceptionGuard",
  description: "Overview of DeceptionGuard capabilities and plan structure.",
};

export default function PricingPage() {
  return (
    <div className="flex min-h-dvh flex-col bg-slate-50 text-slate-900">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 sm:px-6 py-4">
          <Link href="/" className="flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-blue-950" aria-hidden="true" />
            <span className="font-bold text-blue-950">DeceptionGuard</span>
          </Link>
          <Link href="/login" className="text-sm font-medium text-blue-950 hover:underline">
            Staff Sign In
          </Link>
        </div>
      </header>

      <main className="mx-auto w-full max-w-5xl flex-1 px-4 sm:px-6 py-8 sm:py-10 space-y-6">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-slate-950">
            Product &amp; Pricing
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Evidence-driven verification, deterministic policy evaluation, and auditability.
          </p>
        </div>

        <div className="grid gap-6 md:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle>Included Capabilities</CardTitle>
              <CardDescription>Verified features available in the current platform</CardDescription>
            </CardHeader>
            <CardContent className="space-y-2 text-sm text-slate-700">
              <p>• AI-assisted structured claim extraction with prompt-injection isolation</p>
              <p>• Deterministic policy engine, evidence verifier, and exception validator</p>
              <p>• Claim vs. Fact separation and Verification Trust Ledger</p>
              <p>• Isolated counterfactual Simulation Lab and Test Lab benchmarks</p>
              <p>• Role-based access control (Admin, Analyst, Reviewer, Viewer) &amp; Audit Logs</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Plans &amp; Commercial Terms</CardTitle>
              <CardDescription>Pending owner confirmation</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3 text-sm text-slate-700">
              <p>
                <strong>Plan Tiers &amp; Pricing:</strong> [OWNER TO CONFIRM: Plan names and monthly/annual pricing]
              </p>
              <p>
                <strong>Evaluation / Case Limits:</strong> [OWNER TO CONFIRM: Monthly case/API quota per plan]
              </p>
              <p>
                <strong>Enterprise / Custom Licensing:</strong> [OWNER TO CONFIRM: Sales contact or custom terms]
              </p>
            </CardContent>
          </Card>
        </div>
      </main>
      <PublicFooter />
    </div>
  );
}

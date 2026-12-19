import type { Metadata } from "next";
import Link from "next/link";
import { ShieldCheck } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { PublicFooter } from "@/components/layout/public-footer";

export const metadata: Metadata = {
  title: "Contact — DeceptionGuard",
  description: "Contact information for DeceptionGuard support and administration.",
};

export default function ContactPage() {
  return (
    <div className="flex min-h-dvh flex-col bg-slate-50 text-slate-900">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-4xl items-center justify-between px-4 sm:px-6 py-4">
          <Link href="/" className="flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-blue-950" aria-hidden="true" />
            <span className="font-bold text-blue-950">DeceptionGuard</span>
          </Link>
          <Link href="/portal" className="text-sm font-medium text-blue-950 hover:underline">
            Customer Portal
          </Link>
        </div>
      </header>

      <main className="mx-auto w-full max-w-4xl flex-1 px-4 sm:px-6 py-8 sm:py-10 space-y-6">
        <h1 className="text-3xl font-bold tracking-tight text-slate-950">Contact</h1>
        <Card>
          <CardHeader>
            <CardTitle>Support &amp; Inquiries</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm text-slate-700">
            <p>
              <strong>Support Email:</strong> [OWNER TO CONFIRM: Support email address]
            </p>
            <p>
              <strong>Support Hours:</strong> [OWNER TO CONFIRM: Support hours and timezone]
            </p>
            <p>
              <strong>Office Address:</strong> [OWNER TO CONFIRM: Business address]
            </p>
            <p className="pt-2 text-slate-600">
              For refund or order-specific requests, please use the{" "}
              <Link href="/portal" className="font-medium text-blue-950 hover:underline">
                Customer Request Portal
              </Link>
              .
            </p>
          </CardContent>
        </Card>
      </main>
      <PublicFooter />
    </div>
  );
}

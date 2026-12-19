"use client";

import { useState } from "react";
import Link from "next/link";
import { Loader2, Search, Send, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Textarea } from "@/components/ui/input";
import { DecisionBadge } from "@/components/shared/status-badge";
import { PublicFooter } from "@/components/layout/public-footer";
import { formatDateTime } from "@/lib/utils/dates";
import type { DecisionOutcome } from "@/types";

interface SubmitResponse {
  case_reference: string;
  status: string;
  outcome: DecisionOutcome;
  message: string;
  missing_fields: string[];
  timestamp: string;
}

interface StatusResponse {
  case_reference: string;
  category: string;
  status: string;
  submitted_at: string;
  outcome: DecisionOutcome | null;
  missing_fields: string[];
}

export default function CustomerPortalPage() {
  const [customerRef, setCustomerRef] = useState("");
  const [category, setCategory] = useState("refund");
  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitResult, setSubmitResult] = useState<SubmitResponse | null>(null);

  const [lookupCaseRef, setLookupCaseRef] = useState("");
  const [lookupCustomerRef, setLookupCustomerRef] = useState("");
  const [lookingUp, setLookingUp] = useState(false);
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [lookupResult, setLookupResult] = useState<StatusResponse | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitError(null);
    setSubmitResult(null);
    setSubmitting(true);

    try {
      const res = await fetch("/api/portal/submit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customer_reference: customerRef,
          category,
          customer_message: message,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setSubmitError(json?.error?.message ?? "Unable to submit request.");
        return;
      }
      setSubmitResult(json);
      setLookupCaseRef(json.case_reference);
      setLookupCustomerRef(customerRef);
    } catch {
      setSubmitError("Network error while submitting request.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleLookup(e: React.FormEvent) {
    e.preventDefault();
    setLookupError(null);
    setLookupResult(null);
    setLookingUp(true);

    try {
      const params = new URLSearchParams({
        case_reference: lookupCaseRef.trim(),
        customer_reference: lookupCustomerRef.trim(),
      });
      const res = await fetch(`/api/portal/status?${params.toString()}`);
      const json = await res.json();
      if (!res.ok) {
        setLookupError(json?.error?.message ?? "Request not found.");
        return;
      }
      setLookupResult(json.request);
    } catch {
      setLookupError("Network error while checking status.");
    } finally {
      setLookingUp(false);
    }
  }

  return (
    <div className="flex min-h-dvh flex-col bg-slate-50 text-slate-900">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 sm:px-6 py-4">
          <Link href="/" className="flex items-center gap-2.5">
            <ShieldCheck className="h-6 w-6 text-blue-950" aria-hidden="true" />
            <span className="text-lg font-bold tracking-tight text-blue-950">
              DeceptionGuard Support
            </span>
          </Link>
          <div className="flex items-center gap-3">
            <Link href="/login">
              <Button variant="outline" size="sm">
                Staff Sign In
              </Button>
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-5xl flex-1 px-4 sm:px-6 py-8 sm:py-10 space-y-8">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-slate-950">
            Customer Request Portal
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Submit a refund or support request, or track an existing case using your reference ID.
          </p>
        </div>

        <div className="grid gap-6 lg:grid-cols-2">
          {/* Submit New Request */}
          <Card>
            <CardHeader>
              <CardTitle>Submit a Request</CardTitle>
              <CardDescription>
                Your request is evaluated against verified order records and current company policy.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleSubmit} className="space-y-4">
                {submitError ? (
                  <div
                    role="alert"
                    className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800"
                  >
                    {submitError}
                  </div>
                ) : null}

                <div className="space-y-1.5">
                  <label htmlFor="portal_customer_ref" className="text-sm font-medium text-slate-700">
                    Order / Customer Reference
                  </label>
                  <Input
                    id="portal_customer_ref"
                    required
                    value={customerRef}
                    onChange={(e) => setCustomerRef(e.target.value)}
                    placeholder="e.g., TXN-102 or CUST-101"
                  />
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="portal_category" className="text-sm font-medium text-slate-700">
                    Request Type
                  </label>
                  <select
                    id="portal_category"
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="min-h-11 md:min-h-0 md:h-9 w-full rounded-md border border-slate-200 bg-white px-3 text-base md:text-sm text-slate-700"
                  >
                    <option value="refund">Refund Request</option>
                    <option value="delivery">Delivery Issue</option>
                    <option value="cancellation">Cancellation</option>
                    <option value="payment">Payment Inquiry</option>
                    <option value="other">Other</option>
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="portal_message" className="text-sm font-medium text-slate-700">
                    Describe Your Request
                  </label>
                  <Textarea
                    id="portal_message"
                    required
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    placeholder="Explain what you need help with..."
                  />
                </div>

                <Button
                  type="submit"
                  disabled={submitting}
                  className="w-full bg-blue-950 text-white hover:bg-blue-900"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" />
                      Submitting...
                    </>
                  ) : (
                    <>
                      <Send className="mr-2 h-4 w-4" aria-hidden="true" />
                      Submit Request
                    </>
                  )}
                </Button>
              </form>

              {submitResult ? (
                <div className="mt-5 rounded-md border border-slate-200 bg-slate-50 p-4 space-y-2 text-sm">
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-xs font-semibold text-slate-700">
                      {submitResult.case_reference}
                    </span>
                    <DecisionBadge outcome={submitResult.outcome} />
                  </div>
                  <p className="text-slate-700">{submitResult.message}</p>
                  {submitResult.missing_fields.length > 0 ? (
                    <p className="text-xs text-amber-800">
                      Requested details: {submitResult.missing_fields.join(", ")}
                    </p>
                  ) : null}
                </div>
              ) : null}
            </CardContent>
          </Card>

          {/* Check Request Status */}
          <Card>
            <CardHeader>
              <CardTitle>Track Existing Request</CardTitle>
              <CardDescription>
                Enter both your Case Reference and Customer Reference to view status.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleLookup} className="space-y-4">
                {lookupError ? (
                  <div
                    role="alert"
                    className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800"
                  >
                    {lookupError}
                  </div>
                ) : null}

                <div className="space-y-1.5">
                  <label htmlFor="lookup_case_ref" className="text-sm font-medium text-slate-700">
                    Case Reference
                  </label>
                  <Input
                    id="lookup_case_ref"
                    required
                    value={lookupCaseRef}
                    onChange={(e) => setLookupCaseRef(e.target.value)}
                    placeholder="CASE-..."
                  />
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="lookup_customer_ref" className="text-sm font-medium text-slate-700">
                    Order / Customer Reference
                  </label>
                  <Input
                    id="lookup_customer_ref"
                    required
                    value={lookupCustomerRef}
                    onChange={(e) => setLookupCustomerRef(e.target.value)}
                    placeholder="TXN-102 or CUST-101"
                  />
                </div>

                <Button type="submit" variant="outline" disabled={lookingUp} className="w-full">
                  {lookingUp ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" />
                      Checking...
                    </>
                  ) : (
                    <>
                      <Search className="mr-2 h-4 w-4" aria-hidden="true" />
                      Check Status
                    </>
                  )}
                </Button>
              </form>

              {lookupResult ? (
                <div className="mt-5 rounded-md border border-slate-200 bg-slate-50 p-4 space-y-2 text-sm">
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-xs font-semibold">
                      {lookupResult.case_reference}
                    </span>
                    {lookupResult.outcome ? (
                      <DecisionBadge outcome={lookupResult.outcome} />
                    ) : (
                      <span className="text-xs capitalize text-slate-600">
                        {lookupResult.status}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-600">
                    Category: <span className="capitalize">{lookupResult.category}</span> ·
                    Submitted {formatDateTime(lookupResult.submitted_at)}
                  </p>
                  {lookupResult.missing_fields.length > 0 ? (
                    <p className="text-xs text-amber-800">
                      Missing information: {lookupResult.missing_fields.join(", ")}
                    </p>
                  ) : null}
                </div>
              ) : null}
            </CardContent>
          </Card>
        </div>
      </main>
      <PublicFooter />
    </div>
  );
}

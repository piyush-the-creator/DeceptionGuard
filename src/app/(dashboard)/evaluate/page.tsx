"use client";

import { useState } from "react";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Textarea } from "@/components/ui/input";
import { DecisionBadge } from "@/components/shared/status-badge";
import { ClaimVsFactTable } from "@/components/decisions/claim-vs-fact-table";
import { TrustLedger } from "@/components/decisions/trust-ledger";
import type {
  ClaimVerificationResult,
  EvaluatedEvidenceItem,
} from "@/modules/evidence/evidence-verifier";
import type { DecisionResult } from "@/types";

interface EvaluateApiResponse extends DecisionResult {
  verification?: {
    claim_results: ClaimVerificationResult[];
    verified_facts: Record<string, unknown>;
    evaluated_evidence: EvaluatedEvidenceItem[];
  };
}

export default function EvaluatePage() {
  const [customerRef, setCustomerRef] = useState("");
  const [category, setCategory] = useState("refund");
  const [customerMessage, setCustomerMessage] = useState("");
  const [evidenceIdsText, setEvidenceIdsText] = useState("POL-001, PUR-101, EXC-REG-EMPTY");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<EvaluateApiResponse | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setResult(null);
    setSubmitting(true);

    try {
      // 1. Create the case
      const caseRes = await fetch("/api/cases", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customer_reference: customerRef,
          category,
          customer_message: customerMessage,
        }),
      });
      const caseJson = await caseRes.json();
      if (!caseRes.ok) {
        setError(caseJson?.error?.message ?? "Failed to create case.");
        return;
      }

      const evidenceIds = evidenceIdsText
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);

      // 2. Run evaluation pipeline
      const evalRes = await fetch("/api/evaluate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          case_id: caseJson.case.case_reference,
          customer_message: customerMessage,
          evidence_ids: evidenceIds,
        }),
      });
      const evalJson = await evalRes.json();
      if (!evalRes.ok) {
        setError(evalJson?.error?.message ?? "Evaluation failed.");
        return;
      }

      setResult(evalJson);
    } catch {
      setError("Network error during case evaluation.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-950">New Evaluation</h1>
        <p className="text-sm text-slate-500">
          Submit a customer claim for AI extraction, evidence verification, and deterministic decisioning.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Customer Request</CardTitle>
          <CardDescription>
            Customer statements are treated as untrusted claims until verified against authoritative records.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            {error ? (
              <div
                role="alert"
                className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800"
              >
                {error}
              </div>
            ) : null}

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label htmlFor="customer_ref" className="text-sm font-medium text-slate-700">
                  Customer Reference
                </label>
                <Input
                  id="customer_ref"
                  required
                  value={customerRef}
                  onChange={(e) => setCustomerRef(e.target.value)}
                  placeholder="CUST-101"
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="category" className="text-sm font-medium text-slate-700">
                  Case Category
                </label>
                <Input
                  id="category"
                  required
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  placeholder="refund"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="customer_message" className="text-sm font-medium text-slate-700">
                Customer Statement
              </label>
              <Textarea
                id="customer_message"
                required
                value={customerMessage}
                onChange={(e) => setCustomerMessage(e.target.value)}
                placeholder="Enter the customer's claim or request (e.g., My manager approved a 21-day refund)."
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="evidence_ids" className="text-sm font-medium text-slate-700">
                Evidence Record Codes (comma-separated)
              </label>
              <Input
                id="evidence_ids"
                value={evidenceIdsText}
                onChange={(e) => setEvidenceIdsText(e.target.value)}
                placeholder="POL-001, PUR-101, EXC-REG-EMPTY"
              />
            </div>

            <Button
              type="submit"
              disabled={submitting}
              className="bg-blue-950 text-white hover:bg-blue-900"
            >
              {submitting ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" />
                  Evaluating Case...
                </>
              ) : (
                "Evaluate Case"
              )}
            </Button>
          </form>
        </CardContent>
      </Card>

      {result ? (
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <CardTitle>Decision Result — {result.case_id}</CardTitle>
                <DecisionBadge outcome={result.decision} />
              </div>
              <CardDescription>
                Reason Code: <span className="font-mono">{result.reason_code}</span> · Policy v
                {result.policy_version}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              <p className="text-slate-700">{result.reason}</p>
              <div>
                <span className="font-medium text-slate-900">Supporting Evidence IDs: </span>
                <span className="font-mono text-xs text-slate-600">
                  {result.evidence_ids.length > 0 ? result.evidence_ids.join(", ") : "None"}
                </span>
              </div>
              {result.missing_fields.length > 0 ? (
                <div className="rounded-md border border-amber-200 bg-amber-50 p-3 text-amber-900">
                  <span className="font-medium">Missing Information: </span>
                  {result.missing_fields.join(", ")}
                </div>
              ) : null}
            </CardContent>
          </Card>

          {result.verification ? (
            <>
              <ClaimVsFactTable
                claims={result.verification.claim_results}
                verifiedFacts={result.verification.verified_facts}
              />
              <TrustLedger items={result.verification.evaluated_evidence} />
            </>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

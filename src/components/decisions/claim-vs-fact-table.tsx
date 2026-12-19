import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { EvidenceStatusBadge } from "@/components/shared/status-badge";
import type { ClaimVerificationResult } from "@/modules/evidence/evidence-verifier";

function formatValue(val: unknown): string {
  if (val === undefined || val === null || val === "") return "Not specified";
  return String(val);
}

export function ClaimVsFactTable({
  claims,
  verifiedFacts,
}: {
  claims: ClaimVerificationResult[];
  verifiedFacts: Record<string, unknown>;
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Claim vs. Fact Separation</CardTitle>
        <CardDescription>
          Customer assertions compared against authoritative records. Claims never self-verify.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {claims.length === 0 ? (
          <div className="rounded-md border border-slate-200 bg-slate-50 p-4 text-sm text-slate-600">
            No structured claims were extracted from the customer statement. The decision was
            evaluated directly from verified records in the Trust Ledger below.
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Field</TableHead>
                <TableHead>Customer Claim</TableHead>
                <TableHead>Verified Fact</TableHead>
                <TableHead>Evidence Source</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {claims.map((c) => {
                const fact =
                  c.field in verifiedFacts
                    ? formatValue(verifiedFacts[c.field])
                    : "No matching authoritative fact";
                const sources = [
                  ...c.supporting_evidence_ids,
                  ...c.contradicting_evidence_ids,
                ];
                return (
                  <TableRow key={c.claim_id}>
                    <TableCell className="font-mono text-xs font-semibold">{c.field}</TableCell>
                    <TableCell>{formatValue(c.claimed_value)}</TableCell>
                    <TableCell className="text-slate-700">{fact}</TableCell>
                    <TableCell className="font-mono text-xs">
                      {sources.length > 0 ? sources.join(", ") : "None"}
                    </TableCell>
                    <TableCell>
                      <EvidenceStatusBadge status={c.status} />
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        )}
      </CardContent>
    </Card>
  );
}

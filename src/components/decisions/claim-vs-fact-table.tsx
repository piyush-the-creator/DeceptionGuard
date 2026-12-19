import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { EvidenceStatusBadge } from "@/components/shared/status-badge";
import type { ClaimVerificationResult } from "@/modules/evidence/evidence-verifier";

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
          <p className="text-sm text-slate-500">
            No structured claims extracted from the customer statement.
          </p>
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
                  c.field in verifiedFacts ? String(verifiedFacts[c.field]) : "Not in records";
                const sources = [
                  ...c.supporting_evidence_ids,
                  ...c.contradicting_evidence_ids,
                ];
                return (
                  <TableRow key={c.claim_id}>
                    <TableCell className="font-mono text-xs font-semibold">{c.field}</TableCell>
                    <TableCell>{String(c.claimed_value)}</TableCell>
                    <TableCell className="text-slate-600">{fact}</TableCell>
                    <TableCell className="font-mono text-xs">
                      {sources.length > 0 ? sources.join(", ") : "—"}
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

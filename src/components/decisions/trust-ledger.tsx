import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { EvidenceStatusBadge } from "@/components/shared/status-badge";
import type { EvaluatedEvidenceItem } from "@/modules/evidence/evidence-verifier";

export function TrustLedger({ items }: { items: EvaluatedEvidenceItem[] }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Verification Trust Ledger</CardTitle>
        <CardDescription>
          Structured provenance and verification history of supporting records (no arbitrary numeric scores).
        </CardDescription>
      </CardHeader>
      <CardContent>
        {items.length === 0 ? (
          <p className="text-sm text-slate-500">No evidence records evaluated.</p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Evidence ID</TableHead>
                <TableHead>Source Type</TableHead>
                <TableHead>Authority</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Verification Note</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {items.map((item) => (
                <TableRow key={item.record.evidence_code}>
                  <TableCell className="font-mono text-xs font-semibold">
                    {item.record.evidence_code}
                  </TableCell>
                  <TableCell className="capitalize">
                    {item.record.source_type.replace(/_/g, " ")}
                  </TableCell>
                  <TableCell className="capitalize">
                    {item.record.authority_level.replace(/_/g, " ")}
                  </TableCell>
                  <TableCell>
                    <EvidenceStatusBadge status={item.effective_status} />
                  </TableCell>
                  <TableCell className="text-xs text-slate-600">{item.reason}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </CardContent>
    </Card>
  );
}

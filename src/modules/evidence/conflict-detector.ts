import type { EvidenceRecord } from "@/types";
import { isAuthoritativeLevel } from "./evidence-authority";

export interface EvidenceConflict {
  field: string;
  record_ids: string[];
  authorities: string[];
  effective_dates: Array<string | null | undefined>;
  description: string;
  resolved: boolean;
}

/**
 * Detects incompatible values across active, non-superseded authoritative evidence records.
 * Never resolves genuine conflicts merely by timestamp ordering.
 */
export function detectEvidenceConflicts(
  records: EvidenceRecord[],
  supersededIds: ReadonlySet<string>,
): EvidenceConflict[] {
  const activeAuthoritative = records.filter(
    (r) =>
      !supersededIds.has(r.id) &&
      !supersededIds.has(r.evidence_code) &&
      r.verification_status === "verified" &&
      isAuthoritativeLevel(r.authority_level),
  );

  const fieldValues = new Map<
    string,
    Array<{ record: EvidenceRecord; serialized: string }>
  >();

  for (const record of activeAuthoritative) {
    const meta = record.metadata ?? {};
    for (const [key, val] of Object.entries(meta)) {
      if (val === undefined) continue;
      // Ignore descriptive-only metadata fields
      if (key === "notes" || key === "description") continue;
      const list = fieldValues.get(key) ?? [];
      list.push({ record, serialized: JSON.stringify(val) });
      fieldValues.set(key, list);
    }
  }

  const conflicts: EvidenceConflict[] = [];
  for (const [field, entries] of fieldValues.entries()) {
    const distinctValues = new Set(entries.map((e) => e.serialized));
    if (distinctValues.size > 1) {
      conflicts.push({
        field,
        record_ids: entries.map((e) => e.record.evidence_code),
        authorities: entries.map((e) => e.record.authority_level),
        effective_dates: entries.map((e) => e.record.effective_from),
        description: `Authoritative records disagree on "${field}".`,
        resolved: false,
      });
    }
  }

  return conflicts;
}

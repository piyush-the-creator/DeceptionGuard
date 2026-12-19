import type { EvidenceAuthorityLevel, EvidenceRecord, EvidenceSourceType } from "@/types";

const AUTHORITATIVE_LEVELS: ReadonlySet<EvidenceAuthorityLevel> = new Set([
  "authoritative",
  "authoritative_for_transaction",
  "authoritative_for_exception",
]);

const EXPECTED_AUTHORITY_BY_SOURCE: Record<EvidenceSourceType, EvidenceAuthorityLevel> = {
  official_policy: "authoritative",
  policy_correction: "authoritative",
  transaction_record: "authoritative_for_transaction",
  exception_register: "authoritative_for_exception",
  management_approval: "authoritative_for_exception",
  internal_communication: "contextual",
  customer_message: "unverified",
  external_document: "unverified",
};

export function isAuthoritativeLevel(level: EvidenceAuthorityLevel): boolean {
  return AUTHORITATIVE_LEVELS.has(level);
}

/**
 * Validates that an evidence record's declared authority level is consistent
 * with its source type. For example, a customer_message can never be authoritative.
 */
export function hasValidSourceAuthority(record: EvidenceRecord): boolean {
  const expected = EXPECTED_AUTHORITY_BY_SOURCE[record.source_type];
  if (!expected) return false;

  if (expected === "contextual" || expected === "unverified") {
    return !isAuthoritativeLevel(record.authority_level);
  }

  return record.authority_level === expected || record.authority_level === "authoritative";
}

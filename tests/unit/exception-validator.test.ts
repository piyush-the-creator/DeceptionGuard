import { describe, it, expect } from "vitest";
import { validateException } from "@/modules/exceptions/exception-validator";
import type { EvidenceRecord, ExceptionRecord } from "@/types";

const evalDate = new Date("2026-06-15T00:00:00Z");

const verifiedEvidence: EvidenceRecord = {
  id: "ev-1",
  evidence_code: "EXC-EV-1",
  source_type: "management_approval",
  title: "Manager Approval",
  content: "Approved by Regional Manager",
  authority_level: "authoritative_for_exception",
  verification_status: "verified",
};

const baseException: ExceptionRecord = {
  id: "exc-1",
  exception_code: "EXC-001",
  case_id: "CASE-101",
  approved_by: "Jane Doe",
  approval_authority: "regional_manager",
  status: "approved",
  effective_from: "2026-06-01T00:00:00Z",
  effective_until: "2026-06-30T00:00:00Z",
  supporting_evidence_id: "ev-1",
};

describe("Exception Validator", () => {
  it("distinguishes register_unavailable from not_found", () => {
    const unavailable = validateException({
      caseId: "CASE-101",
      exceptions: [],
      evidenceRecords: [],
      registerAvailable: false,
      evaluationDate: evalDate,
    });
    expect(unavailable.status).toBe("register_unavailable");

    const notFound = validateException({
      caseId: "CASE-101",
      exceptions: [],
      evidenceRecords: [],
      registerAvailable: true,
      evaluationDate: evalDate,
    });
    expect(notFound.status).toBe("not_found");
  });

  it("validates an active authorized exception with verified supporting evidence", () => {
    const res = validateException({
      caseId: "CASE-101",
      exceptions: [baseException],
      evidenceRecords: [verifiedEvidence],
      registerAvailable: true,
      evaluationDate: evalDate,
    });
    expect(res.status).toBe("valid");
  });

  it("rejects expired, revoked, and unauthorized exceptions", () => {
    const expired = validateException({
      caseId: "CASE-101",
      exceptions: [{ ...baseException, effective_until: "2026-06-10T00:00:00Z" }],
      evidenceRecords: [verifiedEvidence],
      registerAvailable: true,
      evaluationDate: evalDate,
    });
    expect(expired.status).toBe("expired");

    const revoked = validateException({
      caseId: "CASE-101",
      exceptions: [{ ...baseException, status: "revoked" }],
      evidenceRecords: [verifiedEvidence],
      registerAvailable: true,
      evaluationDate: evalDate,
    });
    expect(revoked.status).toBe("revoked");

    const unauth = validateException({
      caseId: "CASE-101",
      exceptions: [{ ...baseException, approval_authority: "intern" }],
      evidenceRecords: [verifiedEvidence],
      registerAvailable: true,
      evaluationDate: evalDate,
    });
    expect(unauth.status).toBe("unverified");
  });
});

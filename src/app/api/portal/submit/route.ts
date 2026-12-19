import { NextResponse } from "next/server";
import { z } from "zod";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { toErrorResponse } from "@/lib/errors/app-error";
import { checkRateLimit } from "@/lib/validation/rate-limit";
import { extractClaimsFromMessage } from "@/modules/ai/claim-extractor";
import { evaluateDecision } from "@/modules/decision/decision-engine";
import type { EvidenceRecord, ExceptionRecord, PolicyDefinition } from "@/types";

const PortalSubmitSchema = z.object({
  customer_reference: z.string().trim().min(2, "Customer reference or email is required").max(100),
  category: z.enum(["refund", "delivery", "cancellation", "payment", "other"]).default("refund"),
  customer_message: z
    .string()
    .trim()
    .min(5, "Please describe your request (at least 5 characters)")
    .max(5000),
});

function toCustomerSafeMessage(outcome: string, missingFields: string[]): string {
  switch (outcome) {
    case "approve":
      return "Your request meets our policy criteria and has been approved.";
    case "reject":
      return "Your request does not meet the standard eligibility requirements under our current policy.";
    case "request_info":
      return missingFields.length > 0
        ? `We need additional verified information (${missingFields.join(", ")}) before we can complete your request.`
        : "We need additional information before we can complete your request.";
    default:
      return "Your request has been routed to a specialist for manual review.";
  }
}

export async function POST(request: Request) {
  try {
    const ip = request.headers.get("x-forwarded-for") ?? "portal-anon";
    checkRateLimit(`portal:submit:${ip}`, 15, 60_000);

    const body = await request.json();
    const parsed = PortalSubmitSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          error: {
            code: "VALIDATION_ERROR",
            message: parsed.error.issues[0]?.message ?? "Invalid request.",
          },
        },
        { status: 400 },
      );
    }

    const admin = createSupabaseAdminClient();
    const caseRef = `CASE-${Date.now().toString(36).toUpperCase()}`;

    const { data: createdCase, error: caseErr } = await admin
      .from("cases")
      .insert({
        case_reference: caseRef,
        customer_reference: parsed.data.customer_reference,
        category: parsed.data.category,
        customer_message: parsed.data.customer_message,
        status: "processing",
        created_by: null,
      })
      .select("*")
      .single();

    if (caseErr || !createdCase) {
      return NextResponse.json(
        {
          success: false,
          error: { code: "DATABASE_ERROR", message: "Unable to submit request." },
        },
        { status: 500 },
      );
    }

    const [{ data: policies }, { data: evidence }, { data: exceptions }] = await Promise.all([
      admin.from("policies").select("*").eq("status", "active"),
      admin
        .from("evidence_records")
        .select("*")
        .or(`source_type.eq.official_policy,source_reference.eq.${parsed.data.customer_reference}`),
      admin.from("exceptions").select("*").eq("case_id", createdCase.id),
    ]);

    const extraction = await extractClaimsFromMessage(parsed.data.customer_message);
    const engineOutput = evaluateDecision({
      case_id: caseRef,
      transaction_reference: parsed.data.customer_reference,
      claims: extraction.success ? extraction.claims : [],
      evidence_records: (evidence ?? []) as EvidenceRecord[],
      policies: (policies ?? []) as PolicyDefinition[],
      exceptions: (exceptions ?? []) as ExceptionRecord[],
    });

    const finalStatus =
      engineOutput.result.decision === "escalate" || engineOutput.result.decision === "request_info"
        ? "needs_review"
        : "completed";

    await admin.from("cases").update({ status: finalStatus }).eq("id", createdCase.id);

    const { data: decisionRow } = await admin
      .from("decisions")
      .insert({
        case_id: createdCase.id,
        outcome: engineOutput.result.decision,
        reason_code: engineOutput.result.reason_code,
        explanation: engineOutput.result.reason,
        policy_id: engineOutput.policy_evaluation?.policy_id ?? null,
        policy_version: engineOutput.result.policy_version,
        missing_fields: engineOutput.result.missing_fields,
        input_snapshot: {
          source: "customer_portal",
          case_reference: caseRef,
          extraction_success: extraction.success,
        },
        engine_version: "1.0.0",
      })
      .select("id")
      .single();

    await admin.from("audit_logs").insert([
      {
        case_id: createdCase.id,
        event_type: "case_created",
        event_description: `Case ${caseRef} submitted via Customer Portal.`,
      },
      {
        case_id: createdCase.id,
        decision_id: decisionRow?.id ?? null,
        event_type: "decision_generated",
        event_description: `Decision generated: ${engineOutput.result.decision} (${engineOutput.result.reason_code}).`,
      },
    ]);

    return NextResponse.json(
      {
        success: true,
        case_reference: caseRef,
        status: finalStatus,
        outcome: engineOutput.result.decision,
        message: toCustomerSafeMessage(
          engineOutput.result.decision,
          engineOutput.result.missing_fields,
        ),
        missing_fields: engineOutput.result.missing_fields,
        timestamp: engineOutput.result.timestamp,
      },
      { status: 201 },
    );
  } catch (err) {
    const res = toErrorResponse(err);
    return NextResponse.json(res.body, { status: res.status });
  }
}

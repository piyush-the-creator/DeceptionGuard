import { NextResponse } from "next/server";
import { requirePermission } from "@/lib/auth/session";
import { toErrorResponse } from "@/lib/errors/app-error";
import { activatePolicy } from "@/repositories/policy.repository";
import { appendAuditEvent } from "@/repositories/audit.repository";

export async function POST(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const user = await requirePermission("policies:manage");
    const { id } = await context.params;
    const activated = await activatePolicy(id);

    await appendAuditEvent({
      event_type: "policy_activated",
      event_description: `Policy ${activated.policy_code} v${activated.version} activated by ${user.email}.`,
      actor_id: user.id,
      metadata: {
        policy_id: activated.id,
        policy_code: activated.policy_code,
        version: activated.version,
      },
    });

    return NextResponse.json({ success: true, policy: activated });
  } catch (err) {
    const res = toErrorResponse(err);
    return NextResponse.json(res.body, { status: res.status });
  }
}

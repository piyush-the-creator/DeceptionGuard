import { NextResponse } from "next/server";
import { requirePermission } from "@/lib/auth/session";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { AppError, toErrorResponse } from "@/lib/errors/app-error";

export async function GET() {
  try {
    await requirePermission("users:manage");
    const admin = createSupabaseAdminClient();

    const [{ data: profiles, error: profErr }, { data: authList, error: authErr }] =
      await Promise.all([
        admin.from("profiles").select("id, full_name, role, created_at").order("created_at"),
        admin.auth.admin.listUsers({ perPage: 200 }),
      ]);

    if (profErr || authErr) {
      throw new AppError("DATABASE_ERROR", "Failed to load team members.", 500);
    }

    const authById = new Map((authList?.users ?? []).map((u) => [u.id, u]));

    const users = (profiles ?? []).map((p) => {
      const authUser = authById.get(p.id as string);
      return {
        id: p.id as string,
        full_name: (p.full_name as string) ?? "",
        email: authUser?.email ?? "—",
        provider:
          typeof authUser?.app_metadata?.provider === "string"
            ? authUser.app_metadata.provider
            : "email",
        role: p.role as string,
        created_at: p.created_at as string,
      };
    });

    return NextResponse.json({ success: true, users });
  } catch (err) {
    const res = toErrorResponse(err);
    return NextResponse.json(res.body, { status: res.status });
  }
}

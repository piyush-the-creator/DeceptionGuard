import "server-only";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { AppError } from "@/lib/errors/app-error";
import { hasPermission, type Permission } from "@/lib/auth/rbac";
import type { UserRole } from "@/types";

export interface AuthenticatedUser {
  id: string;
  email: string;
  full_name: string;
  role: UserRole;
  provider: string;
}

/**
 * Loads the current authenticated user and their server-stored role from `profiles`.
 * Returns null if unauthenticated. Never trusts client-supplied roles.
 */
export async function getCurrentUser(): Promise<AuthenticatedUser | null> {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) {
    return null;
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("full_name, role")
    .eq("id", user.id)
    .single();

  const role = (profile?.role as UserRole | undefined) ?? "viewer";
  const provider =
    typeof user.app_metadata?.provider === "string"
      ? user.app_metadata.provider
      : "email";

  return {
    id: user.id,
    email: user.email ?? "",
    full_name: profile?.full_name ?? "",
    role,
    provider,
  };
}

export async function requireAuth(): Promise<AuthenticatedUser> {
  const user = await getCurrentUser();
  if (!user) {
    throw new AppError("AUTHENTICATION_ERROR", "Authentication is required.", 401);
  }
  return user;
}

export async function requirePermission(permission: Permission): Promise<AuthenticatedUser> {
  const user = await requireAuth();
  if (!hasPermission(user.role, permission)) {
    throw new AppError(
      "AUTHORIZATION_ERROR",
      "You do not have permission to perform this action.",
      403,
    );
  }
  return user;
}

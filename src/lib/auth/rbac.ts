import type { UserRole } from "@/types";

export type Permission =
  | "cases:read"
  | "cases:create"
  | "cases:evaluate"
  | "cases:review"
  | "evidence:read"
  | "evidence:create"
  | "evidence:verify"
  | "policies:read"
  | "policies:manage"
  | "exceptions:read"
  | "exceptions:manage"
  | "simulations:run"
  | "scenarios:run"
  | "audit:read"
  | "users:manage";

const ROLE_PERMISSIONS: Record<UserRole, ReadonlySet<Permission>> = {
  admin: new Set<Permission>([
    "cases:read",
    "cases:create",
    "cases:evaluate",
    "cases:review",
    "evidence:read",
    "evidence:create",
    "evidence:verify",
    "policies:read",
    "policies:manage",
    "exceptions:read",
    "exceptions:manage",
    "simulations:run",
    "scenarios:run",
    "audit:read",
    "users:manage",
  ]),
  analyst: new Set<Permission>([
    "cases:read",
    "cases:create",
    "cases:evaluate",
    "evidence:read",
    "evidence:create",
    "policies:read",
    "exceptions:read",
    "simulations:run",
    "scenarios:run",
    "audit:read",
  ]),
  reviewer: new Set<Permission>([
    "cases:read",
    "cases:review",
    "evidence:read",
    "policies:read",
    "exceptions:read",
    "exceptions:manage",
    "scenarios:run",
    "audit:read",
  ]),
  viewer: new Set<Permission>([
    "cases:read",
    "evidence:read",
    "policies:read",
    "exceptions:read",
    "audit:read",
  ]),
};

export function hasPermission(role: UserRole, permission: Permission): boolean {
  return ROLE_PERMISSIONS[role]?.has(permission) ?? false;
}

export function hasAnyRole(role: UserRole, allowedRoles: readonly UserRole[]): boolean {
  return allowedRoles.includes(role);
}

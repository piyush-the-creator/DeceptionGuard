import { describe, it, expect } from "vitest";
import { hasPermission, hasAnyRole } from "@/lib/auth/rbac";

describe("RBAC permissions", () => {
  it("grants full administrative permissions to admin", () => {
    expect(hasPermission("admin", "policies:manage")).toBe(true);
    expect(hasPermission("admin", "evidence:verify")).toBe(true);
    expect(hasPermission("admin", "users:manage")).toBe(true);
  });

  it("allows analyst to create/evaluate cases and run simulations, but not manage policies or verify evidence", () => {
    expect(hasPermission("analyst", "cases:create")).toBe(true);
    expect(hasPermission("analyst", "cases:evaluate")).toBe(true);
    expect(hasPermission("analyst", "simulations:run")).toBe(true);
    expect(hasPermission("analyst", "policies:manage")).toBe(false);
    expect(hasPermission("analyst", "evidence:verify")).toBe(false);
    expect(hasPermission("analyst", "users:manage")).toBe(false);
  });

  it("allows reviewer to review cases and manage exceptions, but not create cases or manage policies", () => {
    expect(hasPermission("reviewer", "cases:review")).toBe(true);
    expect(hasPermission("reviewer", "exceptions:manage")).toBe(true);
    expect(hasPermission("reviewer", "cases:create")).toBe(false);
    expect(hasPermission("reviewer", "policies:manage")).toBe(false);
  });

  it("restricts viewer to read-only permissions", () => {
    expect(hasPermission("viewer", "cases:read")).toBe(true);
    expect(hasPermission("viewer", "audit:read")).toBe(true);
    expect(hasPermission("viewer", "cases:create")).toBe(false);
    expect(hasPermission("viewer", "cases:evaluate")).toBe(false);
    expect(hasPermission("viewer", "simulations:run")).toBe(false);
  });

  it("evaluates role membership accurately", () => {
    expect(hasAnyRole("reviewer", ["admin", "reviewer"])).toBe(true);
    expect(hasAnyRole("viewer", ["admin", "reviewer"])).toBe(false);
  });
});

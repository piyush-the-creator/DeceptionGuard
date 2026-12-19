"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ErrorState, LoadingState } from "@/components/shared/states";
import { useFetchData } from "@/lib/hooks/use-fetch-data";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import type { UserRole } from "@/types";

interface UserProfile {
  id: string;
  email: string;
  full_name: string;
  role: UserRole;
  provider: string;
}

interface TeamMember {
  id: string;
  full_name: string;
  email: string;
  provider: string;
  role: UserRole;
}

export default function SettingsPage() {
  const router = useRouter();
  const { data: meData, loading, error, reload: reloadMe } = useFetchData<{
    user: UserProfile;
  }>("/api/auth/me");
  const user = meData?.user ?? null;
  const isAdmin = user?.role === "admin";

  const { data: teamData, reload: reloadTeam } = useFetchData<{ users: TeamMember[] }>(
    isAdmin ? "/api/admin/users" : null,
  );

  const [displayName, setDisplayName] = useState<string | null>(null);
  const [savingName, setSavingName] = useState(false);
  const [nameMessage, setNameMessage] = useState<string | null>(null);
  const [nameError, setNameError] = useState<string | null>(null);

  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [savingPass, setSavingPass] = useState(false);
  const [passMessage, setPassMessage] = useState<string | null>(null);
  const [passError, setPassError] = useState<string | null>(null);

  const [roleError, setRoleError] = useState<string | null>(null);
  const [roleMessage, setRoleMessage] = useState<string | null>(null);

  if (loading) return <LoadingState label="Loading account settings..." />;
  if (error) return <ErrorState message={error} onRetry={reloadMe} />;
  if (!user) return null;

  async function handleSaveName(e: React.FormEvent) {
    e.preventDefault();
    if (!user) return;
    setNameError(null);
    setNameMessage(null);
    setSavingName(true);
    try {
      const res = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ full_name: (displayName ?? user.full_name).trim() }),
      });
      const json = await res.json();
      if (!res.ok) {
        setNameError(json?.error?.message ?? "Unable to update display name.");
        return;
      }
      setNameMessage("Display name saved.");
      setDisplayName(null);
      reloadMe();
      router.refresh();
    } catch {
      setNameError("Network error while saving display name.");
    } finally {
      setSavingName(false);
    }
  }

  async function handlePasswordChange(e: React.FormEvent) {
    e.preventDefault();
    setPassError(null);
    setPassMessage(null);
    if (newPassword.length < 8) {
      setPassError("Password must be at least 8 characters.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setPassError("Passwords do not match.");
      return;
    }
    setSavingPass(true);
    try {
      const supabase = createSupabaseBrowserClient();
      const { error: updateErr } = await supabase.auth.updateUser({ password: newPassword });
      if (updateErr) {
        setPassError(updateErr.message);
        return;
      }
      setNewPassword("");
      setConfirmPassword("");
      setPassMessage("Password updated successfully.");
    } catch {
      setPassError("Unable to update password.");
    } finally {
      setSavingPass(false);
    }
  }

  async function handleSignOutAll() {
    const supabase = createSupabaseBrowserClient();
    await supabase.auth.signOut({ scope: "global" });
    router.push("/login");
    router.refresh();
  }

  async function handleRoleChange(userId: string, newRole: UserRole) {
    setRoleError(null);
    setRoleMessage(null);
    try {
      const res = await fetch(`/api/admin/users/${userId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ role: newRole }),
      });
      const json = await res.json();
      if (!res.ok) {
        setRoleError(json?.error?.message ?? "Unable to update role.");
        return;
      }
      setRoleMessage("User role updated and logged to Audit Logs.");
      reloadTeam();
      reloadMe();
    } catch {
      setRoleError("Network error while updating role.");
    }
  }

  return (
    <div className="max-w-4xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-950">Settings</h1>
        <p className="text-sm text-slate-600">
          Manage your profile, account security, and team permissions.
        </p>
      </div>

      {/* Profile */}
      <Card>
        <CardHeader>
          <CardTitle>Profile</CardTitle>
          <CardDescription>Update your display name shown across the console.</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSaveName} className="space-y-4">
            {nameError ? (
              <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
                {nameError}
              </div>
            ) : null}
            {nameMessage ? (
              <div className="rounded-md border border-green-200 bg-green-50 px-3 py-2 text-sm text-green-800">
                {nameMessage}
              </div>
            ) : null}
            <div className="flex flex-wrap items-end gap-3">
              <div className="flex-1 min-w-[220px] space-y-1.5">
                <label htmlFor="display_name" className="text-sm font-medium text-slate-700">
                  Display Name
                </label>
                <Input
                  id="display_name"
                  required
                  value={displayName ?? user.full_name}
                  onChange={(e) => setDisplayName(e.target.value)}
                />
              </div>
              <Button
                type="submit"
                disabled={savingName}
                className="bg-blue-950 text-white hover:bg-blue-900"
              >
                {savingName ? "Saving..." : "Save Name"}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {/* Security */}
      <Card>
        <CardHeader>
          <CardTitle>Security</CardTitle>
          <CardDescription>
            Authentication provider: <span className="font-medium capitalize">{user.provider}</span>
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          {user.provider === "email" ? (
            <form onSubmit={handlePasswordChange} className="space-y-3">
              {passError ? (
                <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
                  {passError}
                </div>
              ) : null}
              {passMessage ? (
                <div className="rounded-md border border-green-200 bg-green-50 px-3 py-2 text-sm text-green-800">
                  {passMessage}
                </div>
              ) : null}
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <label htmlFor="new_pw" className="text-sm font-medium text-slate-700">
                    New Password (min 8 characters)
                  </label>
                  <Input
                    id="new_pw"
                    type="password"
                    minLength={8}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="confirm_pw" className="text-sm font-medium text-slate-700">
                    Confirm Password
                  </label>
                  <Input
                    id="confirm_pw"
                    type="password"
                    minLength={8}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                  />
                </div>
              </div>
              <Button type="submit" variant="outline" disabled={savingPass}>
                {savingPass ? "Updating..." : "Update Password"}
              </Button>
            </form>
          ) : (
            <p className="rounded-md border border-slate-200 bg-slate-50 p-3 text-sm text-slate-700">
              Your account is authenticated via{" "}
              <span className="font-semibold capitalize">{user.provider}</span> OAuth. Password
              management is handled by your identity provider.
            </p>
          )}

          <div className="border-t border-slate-100 pt-4">
            <Button variant="outline" onClick={handleSignOutAll}>
              Sign Out All Sessions
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Account Details */}
      <Card>
        <CardHeader>
          <CardTitle>Account Details</CardTitle>
          <CardDescription>Read-only server-verified identity metadata.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-2 text-sm">
          <div className="break-all">
            <span className="font-medium text-slate-600">User ID: </span>
            <span className="font-mono text-xs text-slate-700">{user.id}</span>
          </div>
          <div className="break-all">
            <span className="font-medium text-slate-600">Email: </span>
            <span>{user.email}</span>
          </div>
          <div>
            <span className="font-medium text-slate-600">Assigned Role: </span>
            <span className="rounded bg-blue-50 px-2 py-0.5 font-mono text-xs font-semibold uppercase text-blue-950">
              {user.role}
            </span>
          </div>
        </CardContent>
      </Card>

      {/* Team & Roles (ADMIN only) */}
      {isAdmin ? (
        <Card>
          <CardHeader>
            <CardTitle>Team &amp; Roles (Admin)</CardTitle>
            <CardDescription>
              Manage user roles. The last remaining Admin cannot be demoted.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {roleError ? (
              <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
                {roleError}
              </div>
            ) : null}
            {roleMessage ? (
              <div className="rounded-md border border-green-200 bg-green-50 px-3 py-2 text-sm text-green-800">
                {roleMessage}
              </div>
            ) : null}
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Email</TableHead>
                  <TableHead>Provider</TableHead>
                  <TableHead>Role</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {(teamData?.users ?? []).map((member) => (
                  <TableRow key={member.id}>
                    <TableCell className="font-medium">{member.full_name || "—"}</TableCell>
                    <TableCell>{member.email}</TableCell>
                    <TableCell className="capitalize">{member.provider}</TableCell>
                    <TableCell>
                      <select
                        value={member.role}
                        onChange={(e) =>
                          handleRoleChange(member.id, e.target.value as UserRole)
                        }
                        aria-label={`Role for ${member.email}`}
                        className="min-h-11 md:min-h-0 md:h-8 rounded-md border border-slate-200 bg-white px-2 text-base md:text-xs font-medium text-slate-800"
                      >
                        <option value="admin">admin</option>
                        <option value="analyst">analyst</option>
                        <option value="reviewer">reviewer</option>
                        <option value="viewer">viewer</option>
                      </select>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}

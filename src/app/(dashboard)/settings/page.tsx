"use client";

import { useEffect, useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ErrorState, LoadingState } from "@/components/shared/states";

interface UserProfile {
  id: string;
  email: string;
  full_name: string;
  role: string;
}

export default function SettingsPage() {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function load() {
      try {
        const res = await fetch("/api/auth/me");
        const json = await res.json();
        if (!res.ok) {
          setError(json?.error?.message ?? "Unable to load profile.");
          return;
        }
        setUser(json.user);
      } catch {
        setError("Network error while loading profile.");
      } finally {
        setLoading(false);
      }
    }
    void load();
  }, []);

  if (loading) return <LoadingState label="Loading account settings..." />;
  if (error) return <ErrorState message={error} />;
  if (!user) return null;

  return (
    <div className="max-w-2xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-950">Settings</h1>
        <p className="text-sm text-slate-500">Account profile and server-enforced role permissions.</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Authenticated Profile</CardTitle>
          <CardDescription>
            Roles are enforced server-side and via Supabase Row Level Security.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3 text-sm">
          <div>
            <span className="font-medium text-slate-600">Full Name: </span>
            <span>{user.full_name || "—"}</span>
          </div>
          <div>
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
    </div>
  );
}

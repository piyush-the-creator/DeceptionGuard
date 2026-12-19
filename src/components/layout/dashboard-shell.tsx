"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Activity,
  BookOpen,
  ExternalLink,
  FileSearch,
  FlaskConical,
  FolderKanban,
  LayoutDashboard,
  LogOut,
  Menu,
  Scale,
  Settings,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  User,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { useFetchData } from "@/lib/hooks/use-fetch-data";
import type { UserRole } from "@/types";

interface NavItem {
  href: string;
  label: string;
  Icon: typeof LayoutDashboard;
  roles: UserRole[];
}

const NAV_ITEMS: NavItem[] = [
  { href: "/dashboard", label: "Overview", Icon: LayoutDashboard, roles: ["admin", "analyst", "reviewer", "viewer"] },
  { href: "/cases", label: "Cases", Icon: FolderKanban, roles: ["admin", "analyst", "reviewer", "viewer"] },
  { href: "/evaluate", label: "New Evaluation", Icon: Sparkles, roles: ["admin", "analyst"] },
  { href: "/evidence", label: "Evidence Library", Icon: FileSearch, roles: ["admin", "analyst", "reviewer", "viewer"] },
  { href: "/policies", label: "Policies", Icon: Scale, roles: ["admin", "reviewer"] },
  { href: "/exceptions", label: "Exceptions", Icon: ShieldAlert, roles: ["admin", "reviewer"] },
  { href: "/simulations", label: "Simulation Lab", Icon: FlaskConical, roles: ["admin", "analyst"] },
  { href: "/scenarios", label: "Test Lab", Icon: BookOpen, roles: ["admin", "analyst", "reviewer"] },
  { href: "/audit", label: "Audit Logs", Icon: Activity, roles: ["admin", "analyst", "reviewer", "viewer"] },
  { href: "/settings", label: "Settings", Icon: Settings, roles: ["admin", "analyst", "reviewer", "viewer"] },
];

interface MeResponse {
  user?: {
    id: string;
    email: string;
    full_name: string;
    role: UserRole;
  };
}

function getActiveHref(pathname: string, items: NavItem[]): string | null {
  let bestMatch: string | null = null;
  for (const item of items) {
    if (pathname === item.href || pathname.startsWith(`${item.href}/`)) {
      if (!bestMatch || item.href.length > bestMatch.length) {
        bestMatch = item.href;
      }
    }
  }
  return bestMatch;
}

export function DashboardShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);
  const { data: meData } = useFetchData<MeResponse>("/api/auth/me");
  const currentRole: UserRole = meData?.user?.role ?? "viewer";
  const displayName =
    meData?.user?.full_name?.trim() || meData?.user?.email || "Authenticated User";

  const visibleNavItems = NAV_ITEMS.filter((item) => item.roles.includes(currentRole));
  const activeHref = getActiveHref(pathname, visibleNavItems);

  // Close mobile drawer on Escape and lock background body scroll while open
  useEffect(() => {
    if (!mobileOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setMobileOpen(false);
      }
    }
    window.addEventListener("keydown", onKeyDown);

    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [mobileOpen]);

  async function handleLogout() {
    setMobileOpen(false);
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  }

  const navContent = (
    <nav className="flex-1 space-y-1 px-3 py-4" aria-label="Main Navigation">
      {visibleNavItems.map(({ href, label, Icon }) => {
        const active = href === activeHref;
        return (
          <Link
            key={href}
            href={href}
            onClick={() => setMobileOpen(false)}
            aria-current={active ? "page" : undefined}
            className={cn(
              "flex min-h-11 lg:min-h-0 items-center gap-3 rounded-md px-3 py-2.5 lg:py-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-950",
              active
                ? "bg-blue-950 text-white"
                : "text-slate-700 hover:bg-slate-100 hover:text-slate-950",
            )}
          >
            <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{label}</span>
          </Link>
        );
      })}
    </nav>
  );

  return (
    <div className="flex min-h-dvh bg-slate-50 text-slate-900">
      {/* Desktop Sidebar */}
      <aside className="hidden w-64 shrink-0 flex-col border-r border-slate-200 bg-white lg:flex">
        <div className="flex h-14 items-center gap-2.5 border-b border-slate-200 px-5">
          <ShieldCheck className="h-5 w-5 text-blue-950" aria-hidden="true" />
          <span className="font-bold tracking-tight text-blue-950">DeceptionGuard</span>
        </div>
        {navContent}
        <div className="border-t border-slate-200 p-3 space-y-2">
          <div className="flex items-center justify-between gap-2 px-2 text-xs text-slate-600">
            <span className="truncate font-medium" title={displayName}>
              {displayName}
            </span>
            <span className="shrink-0 rounded bg-blue-50 px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase text-blue-950">
              {currentRole}
            </span>
          </div>
          <Button
            variant="ghost"
            className="w-full justify-start text-slate-700 hover:text-red-700"
            onClick={handleLogout}
          >
            <LogOut className="mr-2 h-4 w-4" aria-hidden="true" />
            Sign Out
          </Button>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen ? (
        <div
          className="fixed inset-0 z-50 flex lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Mobile Navigation"
        >
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-10 flex max-h-dvh w-72 max-w-[85vw] flex-col overflow-y-auto overscroll-contain bg-white shadow-xl pb-[max(0.75rem,env(safe-area-inset-bottom))]">
            <div className="flex min-h-14 shrink-0 items-center justify-between border-b border-slate-200 px-4">
              <div className="flex items-center gap-2">
                <ShieldCheck className="h-5 w-5 text-blue-950" aria-hidden="true" />
                <span className="font-bold text-blue-950">DeceptionGuard</span>
              </div>
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                aria-label="Close navigation"
                className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-md text-slate-600 hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-950"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            {navContent}
            <div className="border-t border-slate-200 p-3 space-y-2">
              <div className="flex items-center justify-between gap-2 px-2 text-xs text-slate-600">
                <span className="truncate font-medium" title={displayName}>
                  {displayName}
                </span>
                <span className="shrink-0 rounded bg-blue-50 px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase text-blue-950">
                  {currentRole}
                </span>
              </div>
              <Link
                href="/portal"
                onClick={() => setMobileOpen(false)}
                className="flex min-h-11 items-center gap-3 rounded-md px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100"
              >
                <ExternalLink className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Customer Portal</span>
              </Link>
              <Button
                variant="ghost"
                className="w-full justify-start text-slate-700 hover:text-red-700"
                onClick={handleLogout}
              >
                <LogOut className="mr-2 h-4 w-4" aria-hidden="true" />
                Sign Out
              </Button>
            </div>
          </aside>
        </div>
      ) : null}

      {/* Main Content Area */}
      <div className="flex flex-1 flex-col min-w-0">
        <header className="sticky top-0 z-30 flex min-h-14 items-center justify-between gap-2 border-b border-slate-200 bg-white px-3 sm:px-4 lg:px-8 pt-[env(safe-area-inset-top)]">
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              className="inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-md text-slate-700 hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-950 lg:hidden"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation"
            >
              <Menu className="h-5 w-5" />
            </button>
            <span className="truncate text-sm font-bold text-blue-950 lg:hidden">
              DeceptionGuard
            </span>
            <span className="hidden truncate text-sm font-medium text-slate-600 lg:inline">
              Evidence-Driven Decision Console
            </span>
          </div>
          <div className="flex shrink-0 items-center gap-2 sm:gap-3">
            <Link
              href="/settings"
              className="hidden items-center gap-1.5 rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs text-slate-700 hover:bg-slate-100 sm:inline-flex max-w-[220px]"
              title={displayName}
            >
              <User className="h-3.5 w-3.5 shrink-0 text-blue-950" aria-hidden="true" />
              <span className="truncate font-medium">{displayName}</span>
              <span className="shrink-0 font-mono text-[10px] uppercase text-blue-950">
                {currentRole}
              </span>
            </Link>
            <Link href="/portal" className="hidden sm:inline-flex">
              <Button variant="outline" size="sm">
                Customer Portal
              </Button>
            </Link>
            {currentRole === "admin" || currentRole === "analyst" ? (
              <Link href="/evaluate">
                <Button size="sm" className="bg-blue-950 text-white hover:bg-blue-900">
                  New Evaluation
                </Button>
              </Link>
            ) : null}
          </div>
        </header>
        <main className="flex-1 min-w-0 p-4 lg:p-8 pb-[max(1rem,env(safe-area-inset-bottom))]">
          {children}
        </main>
      </div>
    </div>
  );
}

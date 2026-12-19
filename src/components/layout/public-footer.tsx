import Link from "next/link";

export function PublicFooter({ isAuthenticated = false }: { isAuthenticated?: boolean }) {
  return (
    <footer className="mt-auto border-t border-slate-200 bg-white pb-[env(safe-area-inset-bottom)]">
      <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 sm:px-6 py-5 text-sm text-slate-600 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
          <span className="font-semibold text-blue-950">DeceptionGuard</span>
          <span>Evidence-Driven Decision Intelligence</span>
        </div>
        <nav aria-label="Footer Navigation" className="flex flex-wrap items-center gap-x-4 gap-y-1">
          <Link href="/pricing" className="inline-flex min-h-11 md:min-h-0 items-center hover:text-blue-950 hover:underline">
            Product &amp; Pricing
          </Link>
          <Link href="/privacy" className="inline-flex min-h-11 md:min-h-0 items-center hover:text-blue-950 hover:underline">
            Privacy
          </Link>
          <Link href="/terms" className="inline-flex min-h-11 md:min-h-0 items-center hover:text-blue-950 hover:underline">
            Terms
          </Link>
          <Link href="/contact" className="inline-flex min-h-11 md:min-h-0 items-center hover:text-blue-950 hover:underline">
            Contact
          </Link>
          <Link
            href={isAuthenticated ? "/dashboard" : "/login"}
            className="inline-flex min-h-11 md:min-h-0 items-center font-medium text-blue-950 hover:underline"
          >
            {isAuthenticated ? "Open Dashboard" : "Staff Sign In"}
          </Link>
        </nav>
      </div>
    </footer>
  );
}

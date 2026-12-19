import Link from "next/link";

export function PublicFooter({ isAuthenticated = false }: { isAuthenticated?: boolean }) {
  return (
    <footer className="mt-auto border-t border-slate-200 bg-white">
      <div className="mx-auto flex max-w-6xl flex-col gap-4 px-6 py-6 text-sm text-slate-600 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <span className="font-semibold text-blue-950">DeceptionGuard</span>
          <span>Evidence-Driven Decision Intelligence</span>
        </div>
        <nav aria-label="Footer Navigation" className="flex flex-wrap items-center gap-x-5 gap-y-2">
          <Link href="/pricing" className="hover:text-blue-950 hover:underline">
            Product &amp; Pricing
          </Link>
          <Link href="/privacy" className="hover:text-blue-950 hover:underline">
            Privacy
          </Link>
          <Link href="/terms" className="hover:text-blue-950 hover:underline">
            Terms
          </Link>
          <Link href="/contact" className="hover:text-blue-950 hover:underline">
            Contact
          </Link>
          <Link
            href={isAuthenticated ? "/dashboard" : "/login"}
            className="font-medium text-blue-950 hover:underline"
          >
            {isAuthenticated ? "Open Dashboard" : "Staff Sign In"}
          </Link>
        </nav>
      </div>
    </footer>
  );
}

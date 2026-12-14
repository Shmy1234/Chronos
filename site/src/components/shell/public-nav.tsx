import Link from "next/link";
import { ChronosLogo } from "@/components/brand/chronos-logo";
import { ThemeToggle } from "@/components/ui/theme-toggle";

export function PublicNav() {
  return (
    <header className="sticky top-0 z-30 border-b border-divider bg-bg/95 backdrop-blur-xs">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3 sm:px-6">
        <ChronosLogo href="/" />
        <nav aria-label="Primary" className="flex items-center gap-1 sm:gap-4">
          <Link
            href="/download"
            className="inline-flex min-h-11 items-center rounded-md px-1 sm:px-3 text-sm text-secondary transition-colors hover:text-text"
          >
            Download
          </Link>
          <Link
            href="/ai"
            className="inline-flex min-h-11 items-center rounded-md px-1 sm:px-3 text-sm text-secondary transition-colors hover:text-text"
          >
            Copilot
          </Link>
          <Link
            href="/sign-in"
            className="inline-flex min-h-11 items-center rounded-md border border-divider bg-surface px-2 sm:px-4 text-sm font-medium text-text transition-colors hover:bg-surface-2"
          >
            Sign in
          </Link>
          <ThemeToggle />
        </nav>
      </div>
    </header>
  );
}

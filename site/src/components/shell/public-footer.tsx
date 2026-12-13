import Link from "next/link";

export function PublicFooter() {
  return (
    <footer className="border-t border-divider bg-bg">
      <div className="mx-auto flex max-w-6xl flex-col gap-4 px-4 py-8 text-sm text-secondary sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <p>
          Chronos — deterministic integer-tick order book replay. All displayed outcomes are simulated.
        </p>
        <div className="flex flex-wrap items-center gap-5">
          <Link href="/download" className="hover:text-text">
            Download
          </Link>
          <Link href="/ai" className="hover:text-text">
            AI disclosure
          </Link>
          <Link href="/privacy" className="hover:text-text">
            Privacy
          </Link>
          <Link href="/terms" className="hover:text-text">
            Terms
          </Link>
        </div>
      </div>
    </footer>
  );
}

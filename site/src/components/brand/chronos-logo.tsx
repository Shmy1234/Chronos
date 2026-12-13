import Link from "next/link";

export function ChronosLogo({
  href = "/",
  compact = false,
}: {
  href?: string;
  compact?: boolean;
}) {
  return (
    <Link
      href={href}
      className="inline-flex items-center gap-2.5 text-text no-underline focus-visible:outline-none"
    >
      <svg
        width="28"
        height="28"
        viewBox="0 0 64 64"
        fill="none"
        aria-hidden="true"
        className="shrink-0"
      >
        <rect width="64" height="64" rx="12" fill="var(--surface)" stroke="var(--divider)" strokeWidth="2" />
        <path
          d="M12 24C16 18 24 16 32 18C40 20 46 16 52 22"
          stroke="var(--text-secondary)"
          strokeWidth="3"
          strokeLinecap="round"
        />
        <rect x="14" y="34" width="8" height="12" rx="1.5" fill="var(--text)" />
        <rect x="28" y="26" width="8" height="20" rx="1.5" fill="var(--accent)" />
        <rect x="42" y="38" width="8" height="8" rx="1.5" fill="var(--text)" />
        <line x1="10" y1="50" x2="54" y2="50" stroke="var(--accent)" strokeWidth="3" strokeLinecap="round" />
      </svg>
      {!compact ? (
        <span className="font-display text-lg font-semibold tracking-tight text-text">
          Chronos
        </span>
      ) : null}
    </Link>
  );
}

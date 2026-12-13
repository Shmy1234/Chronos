import Link from "next/link";
import { GuestDemoButton } from "@/components/ui/guest-demo-button";

export const metadata = {
  title: "Download",
};

export default function DownloadPage() {
  return (
    <div className="mx-auto max-w-4xl space-y-8 px-4 py-12 sm:px-6">
      <header className="space-y-3 border-b border-divider pb-6">
        <h1 className="text-3xl font-semibold text-text">Chronos desktop and CLI</h1>
        <p className="text-base text-secondary">
          The website explores pre-computed seeded runs. Install the Tauri desktop app or Python CLI to replay your own CSV order logs live on local CPU and push selected runs to your library.
        </p>
      </header>

      <section className="grid grid-cols-1 gap-6 md:grid-cols-2">
        <div className="space-y-3 rounded-md border border-divider bg-surface p-5">
          <h2 className="text-lg font-semibold text-text">Tauri desktop app (Windows)</h2>
          <p className="text-sm text-secondary">
            Bundles the Chronos web interface with a PyInstaller sidecar of the real Python and C++20 reference engine. Replaces the legacy Tk desktop window and adds one-click Push to Library via device-code sign-in.
          </p>
          <p className="rounded border border-divider bg-bg p-3 text-xs text-secondary">
            SmartScreen notice: v0.2.0 installers are unsigned. On Windows, choose More info then Run anyway after verifying the SHA-256 checksum on the GitHub release.
          </p>
          <a
            href="https://github.com/Shmy1234/Chronos/releases"
            target="_blank"
            rel="noreferrer"
            className="inline-flex min-h-11 items-center rounded-md bg-accent px-4 text-sm font-medium text-accent-ink hover:bg-accent-hover"
          >
            Download from GitHub Releases
          </a>
        </div>

        <div className="space-y-3 rounded-md border border-divider bg-surface p-5">
          <h2 className="text-lg font-semibold text-text">Python CLI</h2>
          <p className="text-sm text-secondary">
            Requires Python 3.11+. Generates synthetic order streams, compares the three fill models, and outputs deterministic JSON reports.
          </p>
          <pre tabIndex={0} className="overflow-x-auto rounded border border-divider bg-bg p-3 font-mono text-xs text-text">
{`python -m pip install .
chronos generate --seed 7 --events 2000 --output orders.csv
chronos compare --input orders.csv --output report.json`}
          </pre>
          <Link href="/sign-in" className="inline-block text-sm font-medium text-accent underline">
            Sign in to pair a desktop device
          </Link>
        </div>
      </section>

      <div className="flex flex-wrap items-center justify-between gap-4 rounded-md border border-divider bg-surface p-5">
        <p className="text-sm text-secondary">
          Want to inspect seeded replays first?
        </p>
        <GuestDemoButton label="Try the demo" redirectTo="/app/replays" />
      </div>
    </div>
  );
}

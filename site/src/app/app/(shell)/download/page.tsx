import { DevicePairForm } from "@/components/shell/device-pair-form";
import { getCurrentUser } from "@/server/auth/session";

export const metadata = {
  title: "Download & Desktop sync",
};

export default async function AppDownloadPage() {
  const user = await getCurrentUser();
  if (!user) return null;

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-semibold text-text">Desktop app and device sync</h1>
        <p className="mt-1 text-sm text-secondary">
          Run the local Chronos engine via the Tauri desktop app, then sign in with a device code and use one-click Push to Library whenever you want to save a local run here. Nothing uploads automatically.
        </p>
      </header>

      <section className="space-y-3 rounded-md border border-divider bg-surface p-5">
        <h2 className="text-lg font-semibold text-text">Pair Chronos Desktop</h2>
        <p className="text-sm text-secondary">
          Open Chronos Desktop, click Sign in with device code, and enter the 6-character code below.
        </p>
        <DevicePairForm isGuest={user.isGuest} />
      </section>

      <section className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div className="space-y-2 rounded-md border border-divider bg-surface p-5">
          <h2 className="text-base font-semibold text-text">Tauri desktop (Windows)</h2>
          <p className="text-sm text-secondary">
            Includes the PyInstaller-bundled Chronos engine sidecar for live local replays of custom CSV order logs.
          </p>
          <p className="text-xs text-secondary">
            Check the release notes for Windows availability and verify the SHA-256 before running the installer.
          </p>
          <a className="inline-block text-sm font-medium text-accent underline" href="https://github.com/Shmy1234/Chronos/releases">
            Browse desktop releases
          </a>
          <p className="text-xs text-secondary">
            After pairing, use Push to Library and open the saved replay in your library.
          </p>
        </div>
        <div className="space-y-2 rounded-md border border-divider bg-surface p-5">
          <h2 className="text-base font-semibold text-text">Python CLI</h2>
          <pre tabIndex={0} className="overflow-x-auto rounded border border-divider bg-bg p-3 font-mono text-xs text-text">
{`chronos generate --seed 7 --events 2000 --output orders.csv
chronos compare --input orders.csv --output report.json`}
          </pre>
        </div>
      </section>
    </div>
  );
}

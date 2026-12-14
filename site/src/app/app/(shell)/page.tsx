import { Metric } from "@/components/ui/metric";
import { RunHighlights } from "@/components/replays/run-highlights";
import { desc, eq } from "drizzle-orm";
import Link from "next/link";
import { getCurrentUser } from "@/server/auth/session";
import { db, schema } from "@/server/db";
import { listRunSummaries } from "@/server/runs/loader";

export const metadata = {
  title: "Dashboard",
};

export default async function DashboardPage() {
  const user = await getCurrentUser();
  if (!user) return null;

  const [runs, items] = await Promise.all([
    listRunSummaries(),
    db
      .select({
        id: schema.libraryItems.id,
        name: schema.libraryItems.name,
        runId: schema.libraryItems.runId,
        starred: schema.libraryItems.starred,
        lastOpenedAt: schema.libraryItems.lastOpenedAt,
        eventCount: schema.runs.eventCount,
        realPnl: schema.runs.realPnl,
        optPessSpread: schema.runs.optPessSpread,
      })
      .from(schema.libraryItems)
      .innerJoin(schema.runs, eq(schema.libraryItems.runId, schema.runs.id))
      .where(eq(schema.libraryItems.workspaceId, user.workspaceId))
      .orderBy(desc(schema.libraryItems.lastOpenedAt))
      .limit(6),
  ]);

  const maxSpread = runs.reduce((best, r) => Math.max(best, Math.abs(r.optPessSpread)), 0);
  const totalEvents = runs.reduce((acc, r) => acc + r.eventCount, 0);

  return (
    <div className="space-y-8">
      <header className="flex flex-wrap items-end justify-between gap-4 border-b border-divider pb-4">
        <div>
          <h1 className="text-2xl font-semibold text-text">Workspace overview</h1>
          <p className="mt-1 text-sm text-secondary">
            {user.isGuest
              ? "Signed in to the shared guest demo workspace (read-only). All figures are simulated."
              : `Welcome back, ${user.name}. All replay figures are simulated.`}
          </p>
        </div>
        <Link
          href="/app/replays/seed-7-2000"
          className="inline-flex min-h-11 items-center rounded-md bg-accent px-4 text-sm font-medium text-accent-ink hover:bg-accent-hover"
        >
          Open featured replay
        </Link>
      </header>

      <RunHighlights runs={runs} />
      <section aria-label="Workspace metrics" className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-md border border-divider bg-surface p-4">
          <p className="text-xs text-secondary">Seeded replays</p>
          <p className="mt-1 font-mono text-2xl font-semibold text-text tabular-nums">
            <Metric value={runs.length} />
          </p>
        </div>
        <div className="rounded-md border border-divider bg-surface p-4">
          <p className="text-xs text-secondary">Seeded grid events</p>
          <p className="mt-1 font-mono text-2xl font-semibold text-text tabular-nums">
            <Metric value={totalEvents} />
          </p>
        </div>
        <div className="rounded-md border border-divider bg-surface p-4">
          <p className="text-xs text-secondary">Largest simulated P&amp;L gap (tick-lots)</p>
          <p className="mt-1 font-mono text-2xl font-semibold text-accent tabular-nums">
            <Metric value={maxSpread} />
          </p>
        </div>
      </section>

      <section aria-label="Quick start" className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <Link
          href="/app/replays"
          className="rounded-md border border-divider bg-surface p-4 transition-colors hover:bg-surface-2"
        >
          <h2 className="text-base font-semibold text-text">Step through a replay</h2>
          <p className="mt-1 text-sm text-secondary">
            Scrub integer-tick order book frames and jump to the first fill disagreement.
          </p>
        </Link>
        <Link
          href="/app/forecasts"
          className="rounded-md border border-divider bg-surface p-4 transition-colors hover:bg-surface-2"
        >
          <h2 className="text-base font-semibold text-text">Compare seed sensitivity</h2>
          <p className="mt-1 text-sm text-secondary">
            Review optimistic, realistic, and pessimistic P&amp;L across seeds 1 to 8.
          </p>
        </Link>
        <Link
          href="/app/ask"
          className="rounded-md border border-divider bg-surface p-4 transition-colors hover:bg-surface-2"
        >
          <h2 className="text-base font-semibold text-text">Ask about a timestamp</h2>
          <p className="mt-1 text-sm text-secondary">
            Query what happened at time T and jump straight to the cited frame.
          </p>
        </Link>
      </section>

      <section aria-label="Recent items" className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold text-text">Recent replays</h2>
          <Link href="/app/library" className="text-sm font-medium text-accent hover:underline">
            Open library
          </Link>
        </div>
        <div className="divide-y divide-divider rounded-md border border-divider bg-surface">
          {items.map((item) => (
            <Link
              key={item.id}
              href={`/app/replays/${item.runId}`}
              className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-sm hover:bg-surface-2"
            >
              <span className="font-medium text-text">{item.name}</span>
              <span className="font-mono text-xs text-secondary tabular-nums">
                {item.eventCount.toLocaleString("en-US")} events | real P&amp;L {item.realPnl} | gap{" "}
                {item.optPessSpread}
              </span>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}

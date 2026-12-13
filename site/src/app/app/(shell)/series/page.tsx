import Link from "next/link";
import { SeriesChart } from "@/components/replays/series-chart";
import { getRunPayload, listRunSummaries } from "@/server/runs/loader";

export const metadata = {
  title: "Series explorer",
};

export default async function SeriesPage() {
  const runs = await listRunSummaries();
  const featured = await getRunPayload(runs[0]?.id || "seed-7-2000");

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-semibold text-text">Series explorer</h1>
        <p className="mt-1 text-sm text-secondary">
          Inspect mid-price paths and per-model P&amp;L curves over discrete nanosecond timestamps. All series are simulated.
        </p>
      </header>

      <div className="flex flex-wrap gap-2">
        {runs.slice(0, 8).map((run) => (
          <Link
            key={run.id}
            href={`/app/series/${run.id}`}
            className="inline-flex min-h-10 items-center rounded-md border border-divider bg-surface px-3 text-xs font-medium text-text hover:bg-surface-2 hover:text-accent"
          >
            {run.title}
          </Link>
        ))}
      </div>

      {featured ? <SeriesChart run={featured} /> : null}
    </div>
  );
}

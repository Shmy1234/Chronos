import Link from "next/link";
import { notFound } from "next/navigation";
import { getCurrentUser } from "@/server/auth/session";
import { getRunPayload } from "@/server/runs/loader";

export const metadata = {
  title: "Forecast detail",
};

export default async function ForecastDetailPage({
  params,
}: {
  params: Promise<{ runId: string }>;
}) {
  const { runId } = await params;
  const user = await getCurrentUser();
  const run = await getRunPayload(runId, user?.id ?? null);
  if (!run) {
    notFound();
  }

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4 border-b border-divider pb-4">
        <div>
          <p className="text-xs text-secondary">
            <Link href="/app/forecasts" className="hover:text-accent">
              Forecast results
            </Link>{" "}
            / {run.id}
          </p>
          <h1 className="mt-1 text-2xl font-semibold text-text">{run.title}</h1>
          <p className="mt-1 text-sm text-secondary">
            Simulated execution outcomes ({run.event_count.toLocaleString("en-US")} events, seed {run.seed ?? "custom"}).
          </p>
        </div>
        <Link
          href={`/app/replays/${run.id}`}
          className="inline-flex min-h-11 items-center rounded-md bg-accent px-4 text-sm font-medium text-accent-ink hover:bg-accent-hover"
        >
          Inspect replay frames
        </Link>
      </header>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {run.models.map((m) => (
          <article key={m.name} className="space-y-3 rounded-md border border-divider bg-surface p-5">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold capitalize text-text">{m.name}</h2>
              <span className="font-mono text-xs text-secondary">{m.latency_ns / 1000} us</span>
            </div>
            <dl className="space-y-2 border-t border-divider pt-3 font-mono text-sm tabular-nums">
              <div className="flex justify-between">
                <dt className="font-sans text-secondary">Queue rule</dt>
                <dd>{m.queue_rule}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="font-sans text-secondary">Simulated P&amp;L</dt>
                <dd className={m.pnl >= 0 ? "font-semibold text-bid" : "font-semibold text-ask"}>
                  {m.pnl}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="font-sans text-secondary">Fills</dt>
                <dd>{m.fills}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="font-sans text-secondary">Ending position</dt>
                <dd>{m.position}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="font-sans text-secondary">Mark price</dt>
                <dd>{m.mark_price}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="font-sans text-secondary">Book hash</dt>
                <dd className="text-xs text-secondary">{m.book_hash}</dd>
              </div>
            </dl>
          </article>
        ))}
      </div>
    </div>
  );
}

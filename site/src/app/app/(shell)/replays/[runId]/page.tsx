import Link from "next/link";
import { notFound } from "next/navigation";
import { ReplayPlayer } from "@/components/replays/replay-player";
import { getCurrentUser } from "@/server/auth/session";
import { getRunPayload } from "@/server/runs/loader";

export const metadata = {
  title: "Replay detail",
};

export default async function ReplayDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ runId: string }>;
  searchParams: Promise<{ event?: string }>;
}) {
  const { runId } = await params;
  const query = await searchParams;
  const user = await getCurrentUser();
  const run = await getRunPayload(runId, user?.id ?? null);
  if (!run) {
    notFound();
  }

  const initialEvent = query.event ? Number.parseInt(query.event, 10) : undefined;

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-4 border-b border-divider pb-4">
        <div>
          <p className="text-xs text-secondary">
            <Link href="/app/replays" className="hover:text-accent">
              Replays
            </Link>{" "}
            / {run.id}
          </p>
          <h1 className="mt-1 text-2xl font-semibold text-text">{run.title}</h1>
          <p className="mt-1 text-sm text-secondary">{run.summary}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            href={`/app/series/${run.id}`}
            className="inline-flex min-h-11 items-center rounded-md border border-divider bg-surface px-3 text-sm text-text hover:bg-surface-2"
          >
            Series explorer
          </Link>
          <Link
            href={`/app/forecasts/${run.id}`}
            className="inline-flex min-h-11 items-center rounded-md border border-divider bg-surface px-3 text-sm text-text hover:bg-surface-2"
          >
            Forecast results
          </Link>
        </div>
      </header>

      <ReplayPlayer
        run={run}
        initialEventIndex={Number.isFinite(initialEvent) ? initialEvent : undefined}
      />
    </div>
  );
}

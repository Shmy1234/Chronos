import Link from "next/link";
import { notFound } from "next/navigation";
import { SeriesChart } from "@/components/replays/series-chart";
import { getCurrentUser } from "@/server/auth/session";
import { getRunPayload } from "@/server/runs/loader";

export const metadata = {
  title: "Series detail",
};

export default async function SeriesDetailPage({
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
            <Link href="/app/series" className="hover:text-accent">
              Series explorer
            </Link>{" "}
            / {run.id}
          </p>
          <h1 className="mt-1 text-2xl font-semibold text-text">{run.title}</h1>
        </div>
        <Link
          href={`/app/replays/${run.id}`}
          className="inline-flex min-h-11 items-center rounded-md border border-divider bg-surface px-3 text-sm text-text hover:bg-surface-2"
        >
          Open frame replay
        </Link>
      </header>

      <SeriesChart run={run} />
    </div>
  );
}

import Link from "next/link";
import { NewRunPicker } from "@/components/replays/new-run-picker";
import { listRunSummaries } from "@/server/runs/loader";

export const metadata = {
  title: "Replays",
};

export default async function ReplaysPage() {
  const runs = await listRunSummaries();

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-semibold text-text">Replays</h1>
        <p className="mt-1 text-sm text-secondary">
          Select any seeded replay to step through integer-tick order book frames and compare fill models. All outcomes are simulated.
        </p>
      </header>

      <NewRunPicker runs={runs} />

      <div className="overflow-x-auto rounded-md border border-divider bg-surface">
        <table className="w-full border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-divider text-xs text-secondary">
              <th className="px-4 py-2.5 font-medium">Replay</th>
              <th className="px-4 py-2.5 font-medium">Seed</th>
              <th className="px-4 py-2.5 font-medium">Events</th>
              <th className="px-4 py-2.5 font-medium">First diff</th>
              <th className="px-4 py-2.5 font-medium">Optimistic</th>
              <th className="px-4 py-2.5 font-medium">Realistic</th>
              <th className="px-4 py-2.5 font-medium">Pessimistic</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-divider tabular-nums">
            {runs.map((run) => (
              <tr key={run.id} className="hover:bg-surface-2/60">
                <td className="px-4 py-3 font-medium">
                  <Link href={`/app/replays/${run.id}`} className="text-text hover:text-accent">
                    {run.title}
                  </Link>
                  <p className="text-xs font-normal text-secondary">{run.summary}</p>
                </td>
                <td className="px-4 py-3 font-mono">{run.seed ?? "custom"}</td>
                <td className="px-4 py-3 font-mono">{run.eventCount.toLocaleString("en-US")}</td>
                <td className="px-4 py-3 font-mono text-secondary">
                  {run.firstDiffEvent !== null ? `Event ${run.firstDiffEvent}` : "None"}
                </td>
                <td className="px-4 py-3 font-mono">{run.optPnl}</td>
                <td className="px-4 py-3 font-mono">{run.realPnl}</td>
                <td className="px-4 py-3 font-mono">{run.pessPnl}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

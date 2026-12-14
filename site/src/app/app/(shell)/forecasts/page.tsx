import Link from "next/link";
import { listRunSummaries } from "@/server/runs/loader";

export const metadata = {
  title: "Forecast results",
};

export default async function ForecastsPage() {
  const runs = await listRunSummaries();

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-semibold text-text">Forecast results</h1>
        <p className="mt-1 text-sm text-secondary">
          Fill-assumption sensitivity matrix across seeds. Compares simulated P&amp;L under 0 us optimistic, 100 us realistic, and 500 us pessimistic latency models with deterministic book hashes.
        </p>
      </header>

      <div className="overflow-x-auto rounded-md border border-divider bg-surface">
        <table className="w-full border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-divider text-xs text-secondary">
              <th className="px-4 py-2.5 font-medium">Run</th>
              <th className="px-4 py-2.5 font-medium">Events</th>
              <th className="px-4 py-2.5 font-medium">Optimistic</th>
              <th className="px-4 py-2.5 font-medium">Realistic</th>
              <th className="px-4 py-2.5 font-medium">Pessimistic</th>
              <th className="px-4 py-2.5 font-medium">Opt - Pess</th>
              <th className="px-4 py-2.5 font-medium">Trades</th>
              <th className="px-4 py-2.5 font-medium">Rejected</th>
              <th className="px-4 py-2.5 font-medium">Book hash</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-divider font-mono tabular-nums">
            {runs.map((run) => (
              <tr key={run.id} className="hover:bg-surface-2/60">
                <td className="px-4 py-3 font-sans font-medium">
                  <Link href={`/app/forecasts/${run.id}`} className="text-text hover:text-accent">
                    {run.title}
                  </Link>
                </td>
                <td className="px-4 py-3 text-secondary">{run.eventCount.toLocaleString("en-US")}</td>
                <td className="px-4 py-3 text-bid">{run.optPnl}</td>
                <td className="px-4 py-3">{run.realPnl}</td>
                <td className="px-4 py-3 text-ask">{run.pessPnl}</td>
                <td className="px-4 py-3 font-semibold text-accent">{run.optPessSpread}</td>
                <td className="px-4 py-3 text-secondary">{run.trades}</td>
                <td className="px-4 py-3 text-secondary">{run.rejected}</td>
                <td className="px-4 py-3 text-xs text-secondary">{run.bookHash.slice(0, 10)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

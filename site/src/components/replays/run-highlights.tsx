import type { RunSummary } from "@/server/runs/types";

export function RunHighlights({ runs }: { runs: RunSummary[] }) {
  const events = runs.reduce((sum, run) => sum + run.eventCount, 0);
  const trades = runs.reduce((sum, run) => sum + run.trades, 0);
  return (
    <p className="mt-4 text-sm leading-6 text-secondary">
      {runs.length} simulated replays cover {events.toLocaleString("en-US")} events and{" "}
      {trades.toLocaleString("en-US")} book trades. The Python engine matched 8,000 synthetic
      events in 30.446 ms (median of five warm runs, excluding parsing and strategy).
      In a separate 20,000-event simulation, seed 1 moved from +660 to -3,775 tick-lots
      as execution changed from optimistic to pessimistic.
    </p>
  );
}

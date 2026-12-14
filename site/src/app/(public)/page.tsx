import { ReplayTrace } from "@/components/scenery/replay-trace";
import { RunHighlights } from "@/components/replays/run-highlights";
import { DayNightClouds } from "@/components/scenery/day-night-clouds";
import { UseCaseCarousel, type UseCaseSlide } from "@/components/scenery/use-case-carousel";
import { GuestDemoButton } from "@/components/ui/guest-demo-button";
import { listRunSummaries } from "@/server/runs/loader";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const runs = await listRunSummaries();
  const pickIds = ["seed-7-2000", "seed-1-2000", "seed-7-8000", "seed-5-2000"];
  const picked = pickIds
    .map((id) => runs.find((r) => r.id === id))
    .filter((r): r is NonNullable<typeof r> => Boolean(r));

  const slides: UseCaseSlide[] = (picked.length > 0 ? picked : runs.slice(0, 4)).map((run) => ({
    runId: run.id,
    title: run.title,
    scenario: run.summary,
    outcome: `Simulated P&L spanned ${run.optPnl} (optimistic) to ${run.pessPnl} (pessimistic), a ${run.optPessSpread}-tick-lot gap across ${run.trades.toLocaleString("en-US")} book trades.`,
    seed: run.seed ?? 0,
    eventCount: run.eventCount,
    optPnl: run.optPnl,
    realPnl: run.realPnl,
    pessPnl: run.pessPnl,
    bookHash: run.bookHash,
  }));

  return (
    <div className="relative">
      <section className="relative overflow-hidden border-b border-divider">
        <DayNightClouds className="absolute inset-0 h-full w-full" />
        <div className="relative mx-auto grid max-w-6xl items-center gap-8 px-4 py-10 sm:px-6 sm:py-16 lg:grid-cols-[1.4fr_1fr]">
          <div className="max-w-2xl rounded-lg border border-divider bg-bg/90 p-6 backdrop-blur-xs sm:p-8">
            <p className="text-sm font-medium text-accent">
              Deterministic order book replay
            </p>
            <h1 className="mt-3 text-3xl font-semibold tracking-tight text-text sm:text-5xl">
              Measure how latency and queue rules move simulated fills.
            </h1>
            <p className="mt-4 text-base leading-relaxed text-secondary">
              Chronos replays integer-tick order logs through optimistic (0 us), realistic (100 us), and pessimistic (500 us) execution models side by side. Inspect pre-computed seeded runs in the browser or run custom CSV logs locally in the desktop app.
            </p>
            <RunHighlights runs={runs} />
            <div className="mt-6 flex flex-wrap items-center gap-4">
              <GuestDemoButton label="Try the demo" redirectTo="/app" />
              <span className="text-xs text-secondary">
                No sign-up required. All outcomes are simulated.
              </span>
            </div>
          </div>
          <ReplayTrace />
        </div>
      </section>

      <UseCaseCarousel slides={slides} />
    </div>
  );
}

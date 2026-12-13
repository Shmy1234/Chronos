import { AskPanel } from "@/components/ai/ask-panel";
import { listRunSummaries } from "@/server/runs/loader";

export const metadata = {
  title: "Ask Chronos",
};

export default async function AskPage() {
  const runs = await listRunSummaries();

  return (
    <div className="space-y-4">
      <header>
        <h1 className="text-2xl font-semibold text-text">Ask Chronos</h1>
        <p className="mt-1 text-sm text-secondary">
          Ask what happened at time T or why fill models diverged on any replay. Answers cite exact event indices and timestamps. All data is simulated.
        </p>
      </header>

      <div className="rounded-md border border-divider bg-surface p-5">
        <AskPanel runs={runs} />
      </div>
    </div>
  );
}

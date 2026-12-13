import Link from "next/link";

export const metadata = {
  title: "AI copilot disclosure",
};

export default function AiDisclosurePage() {
  return (
    <div className="mx-auto max-w-3xl space-y-6 px-4 py-12 sm:px-6">
      <h1 className="text-3xl font-semibold text-text">Chronos replay copilot</h1>
      <p className="text-sm leading-relaxed text-secondary">
        The Chronos copilot answers timestamped questions such as &ldquo;what happened at time T&rdquo; or &ldquo;where did realistic and pessimistic fills first diverge&rdquo; over a single selected replay.
      </p>

      <section className="space-y-2 rounded-md border border-divider bg-surface p-5">
        <h2 className="text-lg font-semibold text-text">What the copilot sees</h2>
        <p className="text-sm text-secondary">
          Requests are processed on the server only. The server passes the selected replay&apos;s sampled order-book frame, event index, nanosecond timestamp, fill-model P&amp;L summaries, and your question to the configured OpenAI model. It does not read other users&apos; workspaces or private local files.
        </p>
      </section>

      <section className="space-y-2 rounded-md border border-divider bg-surface p-5">
        <h2 className="text-lg font-semibold text-text">Daily caps and local fallback</h2>
        <p className="text-sm text-secondary">
          Signed-in users have 20 requests per day; the shared guest workspace has 50 requests per day. When a cap is reached or no API key is configured, the site falls back to a deterministic frame summary or shows a clear message while all replay tools remain available.
        </p>
      </section>

      <section className="space-y-2 rounded-md border border-divider bg-surface p-5">
        <h2 className="text-lg font-semibold text-text">Simulated data notice</h2>
        <p className="text-sm text-secondary">
          All order books, trades, fills, and P&amp;L numbers in Chronos are simulated with integer ticks, modeled latencies (0 / 100 / 500 us), and no fees or market impact. Nothing on this site is trading advice.
        </p>
      </section>

      <Link href="/" className="inline-block text-sm font-medium text-accent underline">
        Return to home
      </Link>
    </div>
  );
}

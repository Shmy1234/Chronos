import { rules } from "./rules";
import { title } from "./data";

export function Methodology() {
  return (
    <section className="panel methodology">
      <span className="eyebrow">A CONTROLLED SIMULATION</span>
      <h2>Change the execution model. Hold the market constant.</h2>
      <p>
        A seeded integer generator produces one synthetic event log. Each model
        replays the same log through price-time matching, with the same passive
        quoting strategy. Strategy orders are virtual and do not alter the
        market book.
      </p>
      <div className="method-grid">
        {Object.entries(rules).map(([name, description]) => (
          <article key={name} className={name}>
            <h3>{title(name)}</h3>
            <p>{description}</p>
          </article>
        ))}
      </div>
      <h3>What the evidence means</h3>
      <p>
        P&L, fills, depth and trades are simulated. Latency values are modeled
        assumptions, not measured exchange latencies. A common market state hash
        checks that virtual strategy activity leaves the replay unchanged; it
        does not prove exchange fidelity.
      </p>
      <h3>Limits of this experiment</h3>
      <p>
        Single instrument, integer ticks and lots, no fees or impact. P&L need
        not rank in optimistic-to-pessimistic order. The generator can cancel
        already-filled orders; these are rejected and counted. The reference
        path is designed for correctness, not a throughput claim.
      </p>
      <h3>Bring your own run</h3>
      <p>
        Generate a report with the CLI, then use Import report to inspect it
        here. Export JSON keeps the full model comparison and sampled replay
        frames.
      </p>
      <pre>
        python -m chronos demo --seed 7 --events 8000 --output report.json
      </pre>
    </section>
  );
}

import { getRunPayload } from "@/server/runs/loader";

const colors = ["var(--bid)", "var(--text)", "var(--ask)"];
const labels = ["Optimistic", "Realistic", "Pessimistic"];

export async function ReplayTrace() {
  const run = await getRunPayload("seed-7-2000");
  if (!run?.frames.length) return null;
  const series = labels.map((_, i) => run.frames.map(frame => frame.models[i].pnl));
  const min = Math.min(...series.flat());
  const range = Math.max(1, Math.max(...series.flat()) - min);
  const last = Math.max(1, run.frames.length - 1);

  return (
    <figure className="trace rounded-xl border border-divider bg-surface/95 p-5 shadow-xl backdrop-blur-sm sm:p-7">
      <figcaption className="flex flex-wrap justify-between gap-2 text-sm font-semibold">
        Simulated P&amp;L
        <span className="font-mono text-xs text-secondary">SEED {run.seed}</span>
      </figcaption>
      <svg viewBox="-6 0 412 200" className="my-5 w-full overflow-visible" aria-hidden="true">
        {[10, 55, 100, 145, 190].map(y => (
          <line key={y} x2="400" y1={y} y2={y} stroke="var(--divider)" strokeDasharray="3 4" />
        ))}
        {series.map((values, i) => (
          <polyline key={labels[i]} pathLength="1" fill="none" stroke={colors[i]} strokeWidth="2"
            points={values.map((v, j) => [(400 * j / last).toFixed(1), (190 - 180 * (v - min) / range).toFixed(1)].join(",")).join(" ")} />
        ))}
        {series.map((values, i) => (
          <circle key={labels[i]} className="pulse" r="4" fill={colors[i]} cx="400"
            cy={(190 - 180 * ((values.at(-1) ?? min) - min) / range).toFixed(1)} />
        ))}
      </svg>
      <dl className="space-y-2 text-sm">
        {series.map((values, i) => (
          <div key={labels[i]} className="flex justify-between border-t border-divider pt-2" style={{ color: colors[i] }}>
            <dt>{labels[i]}</dt>
            <dd className="font-mono font-semibold">{values.at(-1)?.toLocaleString("en-US")}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-4 text-xs text-secondary">Tick-lots after {run.event_count.toLocaleString("en-US")} events</p>
    </figure>
  );
}

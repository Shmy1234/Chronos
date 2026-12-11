import { Chart } from "./Chart";
import { Depth, Tape } from "./Market";
import { ReplayTransport } from "./ReplayTransport";
import { format, signed, title, type Summary } from "./data";
import { modelHotkeys, queueLabels, rules } from "./rules";
import type { ReplayState } from "./useReplay";

function ExecutionLens({ model }: { model: Summary }) {
  return (
    <section
      className="panel assumptions-panel"
      aria-labelledby="assumptions-title"
    >
      <div className="panel-heading">
        <h2 id="assumptions-title">Execution lens</h2>
        <span className="eyebrow">Modeled</span>
      </div>
      <div className={`lens-title ${model.name}`}>
        <span className="model-dot" aria-hidden="true" />
        {title(model.name)}
      </div>
      <p className="lens-description">{rules[model.name]}</p>
      <dl className="lens-values">
        <div>
          <dt>Latency</dt>
          <dd>{model.latency_ns / 1000} us modeled</dd>
        </div>
        <div>
          <dt>Queue rule</dt>
          <dd>{queueLabels[model.queue_rule] ?? model.queue_rule}</dd>
        </div>
        <div>
          <dt>Simulated fills</dt>
          <dd>{format(model.fills)}</dd>
        </div>
        <div>
          <dt>Position</dt>
          <dd>{signed(model.position)} lots simulated</dd>
        </div>
        <div>
          <dt>Cash balance</dt>
          <dd>{signed(model.cash)} ticks x lots</dd>
        </div>
        <div>
          <dt>Mark price</dt>
          <dd>{format(model.mark_price)} ticks simulated</dd>
        </div>
      </dl>
      <p className="panel-foot">
        Passive quoter uses 2 lots per side and a modeled 100 us decision
        interval. Virtual orders leave the market book unchanged. The model
        excludes fees and market impact.
      </p>
    </section>
  );
}

export function ReplayConsole({ state }: { state: ReplayState }) {
  const { index, selected, setSelected } = state;
  const report = state.report!;
  const frame = state.frame!;
  const activeModel =
    frame.models.find((model) => model.name === selected) ?? frame.models[1];
  const hashesAgree =
    new Set(frame.models.map((model) => model.book_hash)).size === 1;

  return (
    <>
      <div className="run-strip">
        <div className="run-source">
          <span className="status-dot" aria-hidden="true" />
          <strong>Synthetic market</strong>
          <span className="eyebrow">Simulated</span>
        </div>
        <span>
          Seed{" "}
          <b>{report.seed === null ? "imported log" : format(report.seed)}</b>
        </span>
        <span>
          Events <b>{format(report.event_count)}</b>
        </span>
        <span>
          Strategy <b>Passive quoter</b>
        </span>
        <span className="engine-label">
          {report.engine === "native" ? "C++ / native" : "Python / reference"}
        </span>
      </div>
      <section
        className="model-grid"
        aria-label="Simulated execution model results"
      >
        {frame.models.map((model) => (
          <button
            key={model.name}
            className={`model-card ${model.name}`}
            onClick={() => setSelected(model.name)}
            aria-pressed={selected === model.name}
          >
            <span className="model-name">
              <i className="model-dot" aria-hidden="true" />
              {title(model.name)}
              <kbd aria-hidden="true">{modelHotkeys[model.name]}</kbd>
            </span>
            <span className="model-latency">
              {model.latency_ns / 1000} us modeled
            </span>
            <span className="pnl-number">
              {signed(model.pnl)} <small>ticks x lots</small>
            </span>
            <span className="model-fills">{format(model.fills)} fills</span>
            <span className="model-rule">
              {queueLabels[model.queue_rule] ?? model.queue_rule}
            </span>
          </button>
        ))}
      </section>
      <ReplayTransport
        {...state}
        frame={frame}
        eventCount={report.event_count}
        last={report.frames.length - 1}
      />
      <div className="workbench">
        <section
          className="panel performance-panel"
          aria-labelledby="performance-title"
        >
          <div className="panel-heading">
            <div>
              <h2 id="performance-title">Strategy P&L</h2>
              <p>Simulated · ticks x lots</p>
            </div>
            <span className="eyebrow">Same event log</span>
          </div>
          <Chart
            frames={report.frames}
            index={index}
            selected={selected}
            onSelect={setSelected}
          />
          <div className="chart-insight">
            <p>
              <strong>
                {signed(frame.models[0].pnl - frame.models[2].pnl)} ticks x lots
              </strong>{" "}
              optimistic minus pessimistic at this frame.
            </p>
          </div>
        </section>
        <Depth frame={frame} />
        <ExecutionLens model={activeModel} />
        <Tape frame={frame} />
      </div>
      <div className="integrity">
        <span>
          <span
            className={`status-dot ${hashesAgree ? "verified" : "mismatch"}`}
            aria-hidden="true"
          />
          {hashesAgree ? "3 / 3 market hashes agree" : "Market hash mismatch"}
        </span>
        <code>{frame.models[0].book_hash}</code>
        <span>
          {format(frame.models[0].trades)} simulated matches ·{" "}
          {format(frame.models[0].rejected)} rejected events
        </span>
      </div>
    </>
  );
}

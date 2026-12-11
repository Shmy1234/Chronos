import { Chart } from "./Chart";
import { Depth, Tape } from "./Market";
import { format, signed, title } from "./data";
import { modelHotkeys, queueLabels, rules } from "./rules";
import { parseSpeed } from "./urlState";
import type { ReplayState } from "./useReplay";

export function ReplayConsole({ state }: { state: ReplayState }) {
  const {
    index,
    setIndex,
    playing,
    setPlaying,
    speed,
    setSpeed,
    selected,
    setSelected,
  } = state;
  const report = state.report!;
  const frame = state.frame!;
  const activeModel =
    frame.models.find((model) => model.name === selected) ?? frame.models[1];
  return (
    <>
      <div className="run-strip">
        <div>
          <span className="status-dot" />
          <strong>Synthetic market</strong>
          <span className="pill">SIMULATED</span>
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
            className={`model-card ${model.name} ${selected === model.name ? "chosen" : ""}`}
            onClick={() => setSelected(model.name)}
            aria-pressed={selected === model.name}
          >
            <div className="model-top">
              <span className="model-name">
                <i className={`model-dot ${model.name}`} aria-hidden="true" />
                {title(model.name)}
                <kbd className="model-key" aria-hidden="true">
                  {modelHotkeys[model.name]}
                </kbd>
              </span>
              <span className="model-latency">
                {model.latency_ns / 1000} us modeled
              </span>
            </div>
            <div className="pnl-number">
              {signed(model.pnl)}
              <span>ticks x lots</span>
            </div>
            <div className="model-bottom">
              <span>{queueLabels[model.queue_rule] ?? model.queue_rule}</span>
              <span>{format(model.fills)} fills</span>
            </div>
          </button>
        ))}
      </section>
      <div className="analysis-grid">
        <section
          className="panel performance-panel"
          aria-labelledby="performance-title"
        >
          <div className="panel-heading">
            <div>
              <h2 id="performance-title">The cost of an assumption</h2>
              <p>Simulated strategy P&L · ticks x lots</p>
            </div>
            <span className="pill neutral">SAME EVENT LOG</span>
          </div>
          <Chart
            frames={report.frames}
            index={index}
            selected={selected}
            onSelect={setSelected}
          />
          <div className="chart-insight">
            <span className="insight-mark" aria-hidden="true">
              ↳
            </span>
            <p>
              <strong>
                {signed(frame.models[0].pnl - frame.models[2].pnl)} ticks x lots
              </strong>{" "}
              optimistic minus pessimistic at this point. Model choice changes
              simulated outcomes.
            </p>
          </div>
        </section>
        <section
          className="panel assumptions-panel"
          aria-labelledby="assumptions-title"
        >
          <div className="panel-heading">
            <h2 id="assumptions-title">Execution lens</h2>
            <span className="eyebrow">MODELED</span>
          </div>
          <div className="lens-title">
            <span className={`lens-dot ${selected}`} />
            {title(selected)}
          </div>
          <p>{rules[selected]}</p>
          <dl>
            <div>
              <dt>Latency</dt>
              <dd>{activeModel.latency_ns / 1000} us modeled</dd>
            </div>
            <div>
              <dt>Queue rule</dt>
              <dd>
                {queueLabels[activeModel.queue_rule] ?? activeModel.queue_rule}
              </dd>
            </div>
            <div>
              <dt>Simulated fills</dt>
              <dd>{format(activeModel.fills)}</dd>
            </div>
            <div>
              <dt>Position</dt>
              <dd>{signed(activeModel.position)} lots simulated</dd>
            </div>
            <div>
              <dt>Cash balance</dt>
              <dd>{signed(activeModel.cash)} ticks x lots</dd>
            </div>
            <div>
              <dt>Mark price</dt>
              <dd>{format(activeModel.mark_price)} ticks simulated</dd>
            </div>
          </dl>
          <div className="caveat">
            Passive quoter: 2 lots/side, 100 us modeled decision interval.
            Virtual orders do not consume market liquidity; no fees or impact.
          </div>
        </section>
      </div>
      <section className="panel transport" aria-label="Replay controls">
        <div className="transport-head">
          <div>
            <span className="eyebrow">REPLAY TIMELINE</span>
            <strong>
              {format(frame.event_index)}{" "}
              <span>/ {format(report.event_count)} events</span>
            </strong>
          </div>
          <span className="time-readout">
            {(frame.ts_ns / 1e6).toFixed(3)} ms <span>simulated</span>
          </span>
        </div>
        <input
          className="timeline"
          type="range"
          aria-label="Replay frame"
          min="0"
          max={report.frames.length - 1}
          value={index}
          onChange={(event) => {
            setIndex(Number(event.target.value));
            setPlaying(false);
          }}
        />
        <div className="transport-bottom">
          <div className="playback-buttons">
            <button
              aria-label="Restart replay"
              title="First frame (Home)"
              onClick={() => {
                setIndex(0);
                setPlaying(false);
              }}
            >
              ↺
            </button>
            <button
              aria-label="Previous frame"
              title="Previous frame (Left Arrow)"
              disabled={index <= 0}
              onClick={() => {
                setIndex((current) => Math.max(0, current - 1));
                setPlaying(false);
              }}
            >
              ← Prev
            </button>
            <button
              className="primary play-button"
              title="Play or pause (Space)"
              onClick={() => {
                if (index === report.frames.length - 1) setIndex(0);
                setPlaying((current) => !current);
              }}
            >
              {playing ? "Pause" : "Play replay"}
            </button>
            <button
              aria-label="Next frame"
              title="Next frame (Right Arrow)"
              disabled={index >= report.frames.length - 1}
              onClick={() => {
                setIndex((current) =>
                  Math.min(report.frames.length - 1, current + 1),
                );
                setPlaying(false);
              }}
            >
              Step →
            </button>
            <button
              aria-label="Jump to end"
              title="Final frame (End)"
              disabled={index >= report.frames.length - 1}
              onClick={() => {
                setIndex(report.frames.length - 1);
                setPlaying(false);
              }}
            >
              ⇥
            </button>
            <label className="speed-control">
              Speed{" "}
              <select
                value={speed}
                onChange={(event) => setSpeed(parseSpeed(event.target.value))}
              >
                <option value="0.5">0.5x</option>
                <option value="1">1x</option>
                <option value="2">2x</option>
                <option value="4">4x</option>
              </select>
            </label>
          </div>
          <span className="transport-caption">
            <kbd>Space</kbd> play · <kbd>←</kbd>/<kbd>→</kbd> step ·{" "}
            <kbd>Home</kbd>/<kbd>End</kbd> · <kbd>1</kbd>–<kbd>3</kbd> model
          </span>
        </div>
      </section>
      <div className="market-grid">
        <Depth frame={frame} />
        <Tape frame={frame} />
      </div>
      <div className="integrity">
        <span>
          <span className="status-dot" />
          {new Set(frame.models.map((model) => model.book_hash)).size === 1
            ? "3 / 3 market hashes agree"
            : "Market hash mismatch"}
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

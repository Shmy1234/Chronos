import { format, type Frame } from "./data";
import { parseSpeed } from "./urlState";
import type { ReplayState } from "./useReplay";

type TransportState = Pick<
  ReplayState,
  | "index"
  | "setIndex"
  | "playing"
  | "setPlaying"
  | "canPlay"
  | "reducedMotion"
  | "togglePlayback"
  | "speed"
  | "setSpeed"
>;

export function ReplayTransport({
  frame,
  eventCount,
  last,
  index,
  setIndex,
  playing,
  setPlaying,
  canPlay,
  reducedMotion,
  togglePlayback,
  speed,
  setSpeed,
}: TransportState & { frame: Frame; eventCount: number; last: number }) {
  const time = (frame.ts_ns / 1e6).toFixed(3);
  const position = format(frame.event_index);
  const total = format(eventCount);
  const atEnd = index === last;

  function moveTo(next: number) {
    setIndex(next);
    setPlaying(false);
  }

  return (
    <section className="panel transport" aria-label="Replay controls">
      <div className="transport-head">
        <div className="transport-position">
          <strong>
            {position} <span>/ {total} events</span>
          </strong>
          <span className="transport-state">
            {playing ? "Playing" : atEnd ? "End of replay" : "Paused"}
          </span>
        </div>
        <span className="time-readout">
          {time} ms <span>simulated</span>
        </span>
      </div>
      <input
        className="timeline"
        type="range"
        aria-label="Replay frame"
        aria-valuetext={
          position +
          " of " +
          total +
          " events, " +
          time +
          " milliseconds simulated"
        }
        min="0"
        max={last}
        value={index}
        onChange={(event) => moveTo(Number(event.target.value))}
      />
      <div className="transport-bottom">
        <div className="playback-buttons">
          <button
            aria-label="Restart replay"
            title="First frame (Home)"
            onClick={() => moveTo(0)}
          >
            ↺
          </button>
          <button
            aria-label="Previous frame"
            title="Previous frame (Left Arrow)"
            disabled={index <= 0}
            onClick={() => moveTo(Math.max(0, index - 1))}
          >
            ←
          </button>
          <button
            className="primary play-button"
            title="Play or pause (Space)"
            disabled={!canPlay}
            onClick={togglePlayback}
          >
            {playing ? "Pause" : "Play replay"}
          </button>
          <button
            aria-label="Next frame"
            title="Next frame (Right Arrow)"
            disabled={atEnd}
            onClick={() => moveTo(Math.min(last, index + 1))}
          >
            →
          </button>
          <button
            aria-label="Jump to end"
            title="Final frame (End)"
            disabled={atEnd}
            onClick={() => moveTo(last)}
          >
            ⇥
          </button>
          <label className="speed-control">
            <span>Speed</span>
            <select
              value={speed}
              disabled={!canPlay}
              onChange={(event) => setSpeed(parseSpeed(event.target.value))}
            >
              <option value="0.5">0.5x</option>
              <option value="1">1x</option>
              <option value="2">2x</option>
              <option value="4">4x</option>
            </select>
          </label>
        </div>
        {reducedMotion ? (
          <span className="motion-note">Reduced motion · Step or scrub</span>
        ) : (
          <span className="transport-caption">
            <kbd>Space</kbd> play · <kbd>←</kbd>/<kbd>→</kbd> step ·{" "}
            <kbd>Home</kbd>/<kbd>End</kbd> · <kbd>1</kbd>–<kbd>3</kbd> model
          </span>
        )}
      </div>
    </section>
  );
}

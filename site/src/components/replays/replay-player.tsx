"use client";

import { ChevronLeft, ChevronRight, GitCompare, Pause, Play } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { MotionButton } from "@/components/ui/motion-button";
import type { RunPayload } from "@/server/runs/types";

export function ReplayPlayer({
  run,
  initialEventIndex,
}: {
  run: RunPayload;
  initialEventIndex?: number;
}) {
  const initialIdx = useMemo(() => {
    if (initialEventIndex === undefined) return 0;
    const exact = run.frames.findIndex((f) => f.event_index >= initialEventIndex);
    return exact >= 0 ? exact : 0;
  }, [run.frames, initialEventIndex]);

  const [cursor, setCursor] = useState(initialIdx);
  const [playing, setPlaying] = useState(false);

  const frame = run.frames[cursor] ?? run.frames[0];
  const prevFrame = cursor > 0 ? run.frames[cursor - 1] : null;

  useEffect(() => {
    if (!playing) return;
    const timer = window.setInterval(() => {
      setCursor((prev) => {
        if (prev >= run.frames.length - 1) {
          setPlaying(false);
          return prev;
        }
        return prev + 1;
      });
    }, 220);
    return () => window.clearInterval(timer);
  }, [playing, run.frames.length]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (target && ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName)) {
        return;
      }
      if (event.key === "ArrowRight") {
        event.preventDefault();
        setPlaying(false);
        setCursor((c) => Math.min(run.frames.length - 1, c + 1));
      } else if (event.key === "ArrowLeft") {
        event.preventDefault();
        setPlaying(false);
        setCursor((c) => Math.max(0, c - 1));
      } else if (event.key === " ") {
        event.preventDefault();
        setPlaying((p) => !p);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [run.frames.length]);

  function jumpToFirstDiff() {
    if (run.first_diff_event === null) return;
    const idx = run.frames.findIndex((f) => f.event_index === run.first_diff_event);
    if (idx >= 0) {
      setPlaying(false);
      setCursor(idx);
    }
  }

  const maxQty = Math.max(
    1,
    ...frame.bids.slice(0, 6).map((b) => b[1]),
    ...frame.asks.slice(0, 6).map((a) => a[1])
  );

  const bestBid = frame.bids[0]?.[0] ?? 0;
  const bestAsk = frame.asks[0]?.[0] ?? 0;
  const spread = bestBid && bestAsk ? bestAsk - bestBid : 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-divider bg-surface p-4">
        <div className="flex flex-wrap items-center gap-2">
          <MotionButton
            type="button"
            variant="secondary"
            aria-label="Previous sampled frame"
            onClick={() => {
              setPlaying(false);
              setCursor((c) => Math.max(0, c - 1));
            }}
            disabled={cursor === 0}
          >
            <ChevronLeft className="h-4 w-4" />
          </MotionButton>

          <MotionButton
            type="button"
            onClick={() => setPlaying((p) => !p)}
            icon={playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
          >
            {playing ? "Pause" : "Play"}
          </MotionButton>

          <MotionButton
            type="button"
            variant="secondary"
            aria-label="Next sampled frame"
            onClick={() => {
              setPlaying(false);
              setCursor((c) => Math.min(run.frames.length - 1, c + 1));
            }}
            disabled={cursor >= run.frames.length - 1}
          >
            <ChevronRight className="h-4 w-4" />
          </MotionButton>

          {run.first_diff_event !== null ? (
            <MotionButton
              type="button"
              variant="secondary"
              onClick={jumpToFirstDiff}
              icon={<GitCompare className="h-4 w-4" />}
            >
              First difference (event {run.first_diff_event})
            </MotionButton>
          ) : null}
        </div>

        <div className="flex flex-wrap items-center gap-4 font-mono text-xs tabular-nums">
          <span>
            Event <strong className="text-text">{frame.event_index}</strong> /{" "}
            {run.event_count - 1}
          </span>
          <span>
            ts <strong className="text-text">{frame.ts_ns.toLocaleString("en-US")} ns</strong>
          </span>
          <span>
            {frame.action} #{frame.order_id} ({frame.status})
          </span>
        </div>

        <div className="w-full">
          <label htmlFor="replay-seek" className="sr-only">
            Seek replay frame
          </label>
          <input
            id="replay-seek"
            type="range"
            min={0}
            max={Math.max(0, run.frames.length - 1)}
            value={cursor}
            onChange={(e) => {
              setPlaying(false);
              setCursor(Number(e.target.value));
            }}
            className="w-full accent-[var(--accent)]"
          />
          <p className="mt-1 text-xs text-secondary">
            Keyboard: Left / Right to step, Space to play or pause. Pre-computed simulated replay ({run.engine} engine).
          </p>
        </div>
      </div>

      <section aria-label="Fill model comparison" className="overflow-x-auto rounded-md border border-divider bg-surface">
        <table className="w-full border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-divider text-xs text-secondary">
              <th className="px-4 py-2.5 font-medium">Fill model</th>
              <th className="px-4 py-2.5 font-medium">Latency</th>
              <th className="px-4 py-2.5 font-medium">Queue rule</th>
              <th className="px-4 py-2.5 font-medium">Position</th>
              <th className="px-4 py-2.5 font-medium">Fills</th>
              <th className="px-4 py-2.5 font-medium">Simulated P&amp;L</th>
              <th className="px-4 py-2.5 font-medium">Book hash</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-divider font-mono tabular-nums">
            {frame.models.map((m, idx) => {
              const prev = prevFrame?.models[idx];
              const changed = prev && (prev.pnl !== m.pnl || prev.fills !== m.fills);
              return (
                <tr
                  key={m.name}
                  className={`h-11 transition-colors duration-150 ${changed ? "bg-accent/10" : ""}`}
                >
                  <td className="px-4 py-2 font-sans font-medium capitalize text-text">{m.name}</td>
                  <td className="px-4 py-2 text-secondary">{m.latency_ns / 1000} us</td>
                  <td className="px-4 py-2 text-secondary">{m.queue_rule}</td>
                  <td className="px-4 py-2">{m.position}</td>
                  <td className="px-4 py-2">{m.fills}</td>
                  <td className={`px-4 py-2 font-medium ${m.pnl >= 0 ? "text-bid" : "text-ask"}`}>
                    {m.pnl}
                  </td>
                  <td className="px-4 py-2 text-xs text-secondary">{m.book_hash}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </section>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section aria-label="Order book depth" className="rounded-md border border-divider bg-surface p-4">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-base font-semibold text-text">Order book ladder</h2>
            <span className="font-mono text-xs text-secondary tabular-nums">
              Spread: {spread} ticks
            </span>
          </div>
          <div className="grid grid-cols-2 gap-4 font-mono text-xs tabular-nums">
            <div>
              <div className="mb-1 flex justify-between border-b border-divider pb-1 text-secondary">
                <span>Bid qty</span>
                <span>Price</span>
              </div>
              <div className="space-y-1">
                {frame.bids.slice(0, 6).map(([price, qty]) => (
                  <div
                    key={`b-${price}`}
                    className="relative flex h-7 items-center justify-between overflow-hidden rounded px-2"
                  >
                    <div
                      className="absolute inset-y-0 right-0 bg-bid/15"
                      style={{ width: `${(qty / maxQty) * 100}%` }}
                    />
                    <span className="relative text-secondary">{qty}</span>
                    <span className="relative font-medium text-bid">{price}</span>
                  </div>
                ))}
              </div>
            </div>

            <div>
              <div className="mb-1 flex justify-between border-b border-divider pb-1 text-secondary">
                <span>Price</span>
                <span>Ask qty</span>
              </div>
              <div className="space-y-1">
                {frame.asks.slice(0, 6).map(([price, qty]) => (
                  <div
                    key={`a-${price}`}
                    className="relative flex h-7 items-center justify-between overflow-hidden rounded px-2"
                  >
                    <div
                      className="absolute inset-y-0 left-0 bg-ask/15"
                      style={{ width: `${(qty / maxQty) * 100}%` }}
                    />
                    <span className="relative font-medium text-ask">{price}</span>
                    <span className="relative text-secondary">{qty}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        <section aria-label="Recent trades at frame" className="rounded-md border border-divider bg-surface p-4">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-base font-semibold text-text">Frame prints &amp; status</h2>
            <span className="font-mono text-xs text-secondary tabular-nums">
              Total trades: {frame.models[0]?.trades ?? 0}
            </span>
          </div>
          {frame.trades.length === 0 ? (
            <p className="text-sm text-secondary">
              No fills printed on event {frame.event_index} ({frame.action}, {frame.status}). Step to the next frame or jump to first difference.
            </p>
          ) : (
            <ul className="divide-y divide-divider font-mono text-xs tabular-nums">
              {frame.trades.map((trade, idx) => (
                <li key={`${trade.maker_id}-${idx}`} className="flex h-9 items-center justify-between">
                  <span className={trade.side === "buy" ? "text-bid" : "text-ask"}>
                    Maker #{trade.maker_id} ({trade.side})
                  </span>
                  <span>
                    {trade.qty} lots @ {trade.price}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}

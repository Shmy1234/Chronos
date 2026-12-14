"use client";

import { useState } from "react";
import type { RunPayload } from "@/server/runs/types";

function buildPath(values: number[], width: number, height: number, minVal: number, maxVal: number): string {
  if (values.length === 0) return "";
  const span = Math.max(1, maxVal - minVal);
  return values
    .map((val, idx) => {
      const x = (idx / Math.max(1, values.length - 1)) * width;
      const y = height - ((val - minVal) / span) * (height - 16) - 8;
      return `${idx === 0 ? "M" : "L"}${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(" ");
}

export function SeriesChart({ run }: { run: RunPayload }) {
  const [selectedIdx, setSelectedIdx] = useState(Math.floor(run.frames.length / 2));
  const width = 760;
  const height = 220;

  const optSeries = run.frames.map((f) => f.models[0]?.pnl ?? 0);
  const realSeries = run.frames.map((f) => f.models[1]?.pnl ?? 0);
  const pessSeries = run.frames.map((f) => f.models[2]?.pnl ?? 0);
  const allPnl = [...optSeries, ...realSeries, ...pessSeries];
  const minPnl = Math.min(...allPnl);
  const maxPnl = Math.max(...allPnl);

  const midSeries = run.frames.map((f) => {
    const b = f.bids[0]?.[0];
    const a = f.asks[0]?.[0];
    if (b && a) return Math.round((b + a) / 2);
    return b || a || f.models[0]?.mark_price || 10000;
  });
  const minMid = Math.min(...midSeries);
  const maxMid = Math.max(...midSeries);

  const active = run.frames[selectedIdx] ?? run.frames[0];
  const markerX = (selectedIdx / Math.max(1, run.frames.length - 1)) * width;

  return (
    <div className="space-y-6">
      <div className="rounded-md border border-divider bg-surface p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-text">Simulated P&amp;L trajectories</h2>
            <p className="text-xs text-secondary">
              Discrete sampled frames for optimistic (0 us), realistic (100 us), and pessimistic (500 us).
            </p>
          </div>
          <div className="flex items-center gap-4 text-xs">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-accent" />
              Optimistic
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-text" />
              Realistic
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-ask" />
              Pessimistic
            </span>
          </div>
        </div>

        <svg
          viewBox={`0 0 ${width} ${height}`}
          role="img"
          aria-label="Simulated P&L trajectory across three fill models"
          className="h-56 w-full"
        >
          <line x1="0" y1={height / 2} x2={width} y2={height / 2} stroke="var(--divider)" strokeDasharray="4 4" />
          <path pathLength="1" d={buildPath(optSeries, width, height, minPnl, maxPnl)} fill="none" stroke="var(--accent)" strokeWidth="2.2" />
          <path pathLength="1" d={buildPath(realSeries, width, height, minPnl, maxPnl)} fill="none" stroke="var(--text)" strokeWidth="2" />
          <path pathLength="1" d={buildPath(pessSeries, width, height, minPnl, maxPnl)} fill="none" stroke="var(--ask)" strokeWidth="2" />
          <line x1={markerX} y1="0" x2={markerX} y2={height} stroke="var(--accent)" strokeWidth="1.5" />
        </svg>

        <div className="mt-3">
          <label htmlFor="series-scrub" className="sr-only">
            Scrub timestamp
          </label>
          <input
            id="series-scrub"
            type="range"
            min={0}
            max={Math.max(0, run.frames.length - 1)}
            value={selectedIdx}
            onChange={(e) => setSelectedIdx(Number(e.target.value))}
            className="w-full accent-[var(--accent)]"
          />
          <div className="mt-2 flex flex-wrap justify-between gap-2 font-mono text-xs text-secondary tabular-nums">
            <span>Event {active.event_index} ({active.ts_ns.toLocaleString("en-US")} ns)</span>
            <span>Opt: {active.models[0]?.pnl}</span>
            <span>Real: {active.models[1]?.pnl}</span>
            <span>Pess: {active.models[2]?.pnl}</span>
          </div>
        </div>
      </div>

      <div className="rounded-md border border-divider bg-surface p-4">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-base font-semibold text-text">Integer-tick mid-price path</h2>
          <span className="font-mono text-xs text-secondary tabular-nums">
            Range: {minMid} – {maxMid} ticks
          </span>
        </div>
        <svg
          viewBox={`0 0 ${width} 140`}
          role="img"
          aria-label="Mid-price trajectory in integer ticks"
          className="h-36 w-full"
        >
          <path pathLength="1" d={buildPath(midSeries, width, 140, minMid, maxMid)} fill="none" stroke="var(--accent)" strokeWidth="2" />
          <line x1={markerX} y1="0" x2={markerX} y2="140" stroke="var(--text-secondary)" strokeWidth="1" strokeDasharray="3 3" />
        </svg>
      </div>
    </div>
  );
}

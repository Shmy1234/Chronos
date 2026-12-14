"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { useState } from "react";
import { GuestDemoButton } from "@/components/ui/guest-demo-button";

export interface UseCaseSlide {
  runId: string;
  title: string;
  scenario: string;
  outcome: string;
  seed: number;
  eventCount: number;
  optPnl: number;
  realPnl: number;
  pessPnl: number;
  bookHash: string;
}

export function UseCaseCarousel({ slides }: { slides: UseCaseSlide[] }) {
  const [index, setIndex] = useState(0);
  const current = slides[index] ?? slides[0];
  if (!current) return null;

  return (
    <section aria-label="Real replay scenarios" className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-2xl font-semibold text-text">Real replay outcomes</h2>
          <p className="mt-1 text-sm text-secondary">
            Every figure below comes directly from the Chronos reference engine over seeded integer-tick logs (simulated).
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            aria-label="Previous scenario"
            onClick={() => setIndex((i) => (i - 1 + slides.length) % slides.length)}
            className="inline-flex h-11 w-11 items-center justify-center rounded-md border border-divider bg-surface text-text hover:bg-surface-2"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <span className="font-mono text-xs text-secondary tabular-nums">
            {index + 1} / {slides.length}
          </span>
          <button
            type="button"
            aria-label="Next scenario"
            onClick={() => setIndex((i) => (i + 1) % slides.length)}
            className="inline-flex h-11 w-11 items-center justify-center rounded-md border border-divider bg-surface text-text hover:bg-surface-2"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 rounded-lg border border-divider bg-surface p-6 lg:grid-cols-12">
        <div className="flex flex-col justify-between gap-5 lg:col-span-7">
          <div className="space-y-3">
            <h3 className="text-xl font-semibold text-text">{current.title}</h3>
            <p className="text-sm leading-relaxed text-secondary">{current.scenario}</p>
            <p className="border-l-2 border-accent pl-3 text-sm font-medium text-text">
              {current.outcome}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <GuestDemoButton
              redirectTo={`/app/replays/${current.runId}`}
              label="Open in demo"
              variant="primary"
            />
            <span className="font-mono text-xs text-secondary">
              book hash {current.bookHash.slice(0, 12)}
            </span>
          </div>
        </div>

        <div className="rounded-md border border-divider bg-bg p-4 font-mono text-xs tabular-nums lg:col-span-5">
          <div className="mb-3 flex items-center justify-between border-b border-divider pb-2 text-secondary">
            <span>Seed {current.seed}</span>
            <span>{current.eventCount.toLocaleString("en-US")} events</span>
          </div>
          <dl className="space-y-2.5">
            <div className="flex items-center justify-between">
              <dt className="text-secondary">Optimistic (0 us, ignore queue)</dt>
              <dd className={current.optPnl >= 0 ? "font-semibold text-bid" : "font-semibold text-ask"}>
                {current.optPnl}
              </dd>
            </div>
            <div className="flex items-center justify-between">
              <dt className="text-secondary">Realistic (100 us, exact queue)</dt>
              <dd className={current.realPnl >= 0 ? "font-semibold text-bid" : "font-semibold text-ask"}>
                {current.realPnl}
              </dd>
            </div>
            <div className="flex items-center justify-between">
              <dt className="text-secondary">Pessimistic (500 us, volume queue)</dt>
              <dd className={current.pessPnl >= 0 ? "font-semibold text-bid" : "font-semibold text-ask"}>
                {current.pessPnl}
              </dd>
            </div>
          </dl>
          <div className="mt-4 flex gap-1.5 pt-2">
            {slides.map((slide, idx) => (
              <button
                key={slide.runId}
                type="button"
                aria-label={`Select ${slide.title}`}
                onClick={() => setIndex(idx)}
                className={`h-2 flex-1 rounded-full transition-colors ${
                  idx === index ? "bg-accent" : "bg-divider"
                }`}
              />
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

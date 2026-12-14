"use client";

import { Play } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { MotionButton } from "@/components/ui/motion-button";
import type { RunSummary } from "@/server/runs/types";

export function NewRunPicker({ runs }: { runs: RunSummary[] }) {
  const router = useRouter();
  const seeds = Array.from(new Set(runs.map((r) => r.seed).filter((s): s is number => s !== null))).sort(
    (a, b) => a - b
  );
  const [seed, setSeed] = useState(seeds[0] ?? 7);
  const matchingCounts = runs
    .filter((r) => r.seed === seed)
    .map((r) => r.eventCount)
    .sort((a, b) => a - b);
  const [events, setEvents] = useState(matchingCounts[0] ?? 2000);

  const matchedRun =
    runs.find((r) => r.seed === seed && r.eventCount === events) ||
    runs.find((r) => r.seed === seed) ||
    runs[0];

  function openRun(e: React.FormEvent) {
    e.preventDefault();
    if (matchedRun) {
      router.push(`/app/replays/${matchedRun.id}`);
    }
  }

  return (
    <form
      onSubmit={openRun}
      className="flex flex-wrap items-end justify-between gap-4 rounded-md border border-divider bg-surface p-4"
    >
      <div className="flex flex-wrap items-end gap-4">
        <div>
          <label htmlFor="picker-seed" className="block text-xs text-secondary">
            Seed
          </label>
          <select
            id="picker-seed"
            value={seed}
            onChange={(e) => {
              const nextSeed = Number(e.target.value);
              setSeed(nextSeed);
              const nextCounts = runs
                .filter((r) => r.seed === nextSeed)
                .map((r) => r.eventCount);
              if (nextCounts.length > 0 && !nextCounts.includes(events)) {
                setEvents(nextCounts[0]);
              }
            }}
            className="mt-1 min-h-11 rounded-md border border-divider bg-bg px-3 text-sm text-text"
          >
            {seeds.map((s) => (
              <option key={s} value={s}>
                Seed {s}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="picker-events" className="block text-xs text-secondary">
            Event count
          </label>
          <select
            id="picker-events"
            value={events}
            onChange={(e) => setEvents(Number(e.target.value))}
            className="mt-1 min-h-11 rounded-md border border-divider bg-bg px-3 text-sm text-text"
          >
            {matchingCounts.map((count) => (
              <option key={count} value={count}>
                {count.toLocaleString("en-US")} events
              </option>
            ))}
          </select>
        </div>

        <MotionButton type="submit" icon={<Play className="h-4 w-4" />}>
          Open matching run
        </MotionButton>
      </div>

      <p className="text-xs text-secondary">
        Showing pre-computed runs from the real engine.{" "}
        <Link href="/app/download" className="font-medium text-accent underline">
          Use desktop or CLI for custom CSV logs
        </Link>
        .
      </p>
    </form>
  );
}

"use client";

import { useState } from "react";
import { MotionButton } from "@/components/ui/motion-button";
import { type ThemeMode, useTheme } from "@/components/ui/theme-provider";

export function SettingsPanel({
  role,
  isGuest,
}: {
  role: string;
  isGuest: boolean;
}) {
  const { mode, setMode } = useTheme();
  const [resetMsg, setResetMsg] = useState("");

  async function triggerGuestReset() {
    const res = await fetch("/api/cron/reset-guest", { method: "POST" });
    if (res.ok) {
      setResetMsg("Guest demo workspace reset to seeded defaults.");
    }
  }

  return (
    <div className="space-y-6">
      <section className="space-y-3 rounded-md border border-divider bg-surface p-5">
        <h2 className="text-base font-semibold text-text">Color theme</h2>
        <div className="flex flex-wrap gap-2">
          {(["system", "light", "dark"] as ThemeMode[]).map((option) => (
            <button
              key={option}
              type="button"
              onClick={() => setMode(option)}
              className={`min-h-11 rounded-md border px-4 text-sm capitalize transition-colors ${
                mode === option
                  ? "border-accent bg-surface-2 font-medium text-accent"
                  : "border-divider bg-bg text-secondary hover:text-text"
              }`}
            >
              {option}
            </button>
          ))}
        </div>
      </section>

      {role === "admin" && !isGuest ? (
        <section className="space-y-3 rounded-md border border-divider bg-surface p-5">
          <h2 className="text-base font-semibold text-text">Admin controls</h2>
          <p className="text-sm text-secondary">
            Reset the shared guest demo workspace to its seeded folders and replays immediately.
          </p>
          <MotionButton type="button" variant="secondary" onClick={triggerGuestReset}>
            Reset guest workspace now
          </MotionButton>
          {resetMsg ? <p className="text-xs text-bid">{resetMsg}</p> : null}
        </section>
      ) : null}
    </div>
  );
}

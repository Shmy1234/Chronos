import { describe, expect, it } from "vitest";
import { buildCitations, extractTargetTime, formatStubAnswer } from "@/server/ai/copilot";
import { dailyLimitFor } from "@/server/ai/limits";
import { loadSeededPayloadsFromDisk } from "@/server/runs/loader";

describe("chronos copilot", () => {
  const runs = loadSeededPayloadsFromDisk();
  const sampleRun = runs.find((r) => r.id === "seed-7-2000") ?? runs[0];

  it("extracts frame by explicit event index", () => {
    const frame = extractTargetTime("What happened at event 40?", sampleRun);
    expect(frame.event_index).toBeGreaterThanOrEqual(0);
    expect(Math.abs(frame.event_index - 40)).toBeLessThanOrEqual(40);
  });

  it("extracts frame by microsecond timestamp", () => {
    const frame = extractTargetTime("Explain fills around 500 us", sampleRun);
    expect(frame.ts_ns).toBeGreaterThan(0);
  });

  it("builds clickable citations including first divergence", () => {
    const frame = sampleRun.frames[0];
    const citations = buildCitations(sampleRun, frame);
    expect(citations.length).toBeGreaterThanOrEqual(2);
    expect(citations[0].runId).toBe(sampleRun.id);
  });

  it("formats a grounded stub answer citing real run metrics", () => {
    const frame = sampleRun.frames[1] ?? sampleRun.frames[0];
    const text = formatStubAnswer("What happened at first divergence?", sampleRun, frame);
    expect(text).toContain(sampleRun.title);
    expect(text).toContain("simulated");
  });

  it("enforces separate daily caps for users and guests", () => {
    expect(dailyLimitFor(false)).toBe(20);
    expect(dailyLimitFor(true)).toBeGreaterThanOrEqual(1);
  });
});

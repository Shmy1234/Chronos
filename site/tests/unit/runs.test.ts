import { describe, expect, it } from "vitest";
import { loadSeededPayloadsFromDisk } from "@/server/runs/loader";

describe("seeded run library", () => {
  it("loads 12 real engine runs with 3 fill models each", () => {
    const runs = loadSeededPayloadsFromDisk();
    expect(runs.length).toBe(12);
    for (const run of runs) {
      expect(run.classification).toBe("simulated");
      expect(run.models.length).toBe(3);
      expect(run.frames.length).toBeGreaterThan(5);
      expect(run.models.map((m) => m.name)).toEqual(["optimistic", "realistic", "pessimistic"]);
    }
  });
});

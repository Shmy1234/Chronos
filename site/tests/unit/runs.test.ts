import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { describe, expect, it } from "vitest";
import { loadSeededPayloadsFromDisk } from "@/server/runs/loader";

describe("seeded run library", () => {
  it("upgrades legacy runs without losing existing rows", async () => {
    const db = new PGlite();
    try {
      await db.exec("CREATE TABLE runs (id text PRIMARY KEY); INSERT INTO runs VALUES ('legacy')");
      await db.exec(readFileSync("drizzle/0000_initial.sql", "utf8"));
      const result = await db.query("SELECT id, owner_id FROM runs");
      expect(result.rows).toEqual([{ id: "legacy", owner_id: null }]);
    } finally {
      await db.close();
    }
  }, 30000);

  it("loads 12 real engine runs with 3 fill models each", () => {
    const runs = loadSeededPayloadsFromDisk();
    expect(runs.length).toBe(12);
    expect(runs.reduce((sum, run) => sum + run.event_count, 0)).toBe(33000);
    expect(runs.reduce((sum, run) => sum + run.models[0].trades, 0)).toBe(11255);
    for (const run of runs) {
      expect(run.classification).toBe("simulated");
      expect(run.models.length).toBe(3);
      expect(run.frames.length).toBeGreaterThan(5);
      expect(run.models.map((m) => m.name)).toEqual(["optimistic", "realistic", "pessimistic"]);
    }
  });
});

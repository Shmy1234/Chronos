import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const report = JSON.parse(readFileSync("dashboard/public/demo.json", "utf8"));

test("bundled sample is reproducible simulated output with a shared market hash", () => {
  assert.equal(report.schema_version, 1);
  assert.equal(report.classification, "simulated");
  assert.equal(report.seed, 7);
  assert.equal(report.event_count, 8000);
  assert.equal(new Set(report.models.map((model) => model.book_hash)).size, 1);
  assert.equal(report.models[0].book_hash, "35453dae3e299dd9");
  assert.ok(report.frames.length > 1);
  assert.equal(report.frames.at(-1).event_index, report.event_count);
});

test("every displayed frame conserves cash, position and mark accounting", () => {
  let previous = -1;
  for (const frame of report.frames) {
    assert.ok(frame.ts_ns >= previous);
    previous = frame.ts_ns;
    assert.equal(new Set(frame.models.map((model) => model.book_hash)).size, 1);
    for (const model of frame.models) {
      assert.equal(model.pnl, model.cash + model.position * model.mark_price);
      assert.ok(Number.isSafeInteger(model.pnl));
    }
  }
  assert.deepEqual(report.frames.at(-1).models, report.models);
});

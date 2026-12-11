import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import ts from "typescript";

const source = readFileSync("dashboard/src/data.ts", "utf8");
const { outputText } = ts.transpileModule(source, {
  compilerOptions: {
    module: ts.ModuleKind.ESNext,
    target: ts.ScriptTarget.ESNext,
  },
});
const { parseReport } = await import(
  `data:text/javascript;base64,${Buffer.from(outputText).toString("base64")}`
);
const sample = JSON.parse(readFileSync("dashboard/public/demo.json", "utf8"));

test("report boundary accepts generated output and an empty replay", () => {
  assert.deepEqual(parseReport(sample), sample);
  const empty = { ...sample, event_count: 0, frames: [] };
  assert.deepEqual(parseReport(empty), empty);
});

test("report boundary rejects invalid metadata before rendering", () => {
  for (const metadata of [
    { event_count: -1 },
    { engine: "unknown" },
    { seed: "seven" },
    { seed: Number.MAX_SAFE_INTEGER + 1 },
  ]) {
    assert.throws(
      () => parseReport({ ...sample, ...metadata }),
      /Invalid report metadata/,
    );
  }
});

test("report boundary rejects broken frame chronology and bounds", () => {
  for (const edit of [
    (report) => (report.frames[0] = null),
    (report) => (report.frames[0].event_index = 0),
    (report) => (report.frames[1].event_index = report.frames[0].event_index),
    (report) => (report.frames[1].ts_ns = report.frames[0].ts_ns - 1),
    (report) => (report.frames.at(-1).event_index = report.event_count + 1),
    (report) => report.frames.pop(),
  ]) {
    const report = structuredClone(sample);
    edit(report);
    assert.throws(() => parseReport(report), /Invalid replay/);
  }
});

test("report boundary rejects invalid model, trade and depth values", () => {
  for (const edit of [
    (report) => (report.models[0].book_hash = "not-a-hash"),
    (report) => (report.models[0].fills = -1),
    (report) => (report.models[0].pnl += 1),
    (report) => (report.frames[0].trades = [{ price: 0, qty: 2, side: "buy" }]),
    (report) => (report.frames[0].bids = [[10, -2]]),
  ]) {
    const report = structuredClone(sample);
    edit(report);
    assert.throws(() => parseReport(report), /Invalid/);
  }
});

test("report boundary rejects a final summary that differs from the last frame", () => {
  const report = structuredClone(sample);
  report.models[0].fills += 1;
  assert.throws(() => parseReport(report), /Invalid replay summary/);
});

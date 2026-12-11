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
const { format, parseReport, signed, title } = await import(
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

test("report boundary rejects non-objects, unsupported schemas, and missing arrays", () => {
  for (const input of [null, undefined, "report", 42]) {
    assert.throws(() => parseReport(input), /not a Chronos report/);
  }
  for (const bad of [
    { ...sample, schema_version: 2 },
    { ...sample, classification: "measured" },
  ]) {
    assert.throws(() => parseReport(bad), /Unsupported report/);
  }
  for (const bad of [
    { ...sample, frames: null },
    { ...sample, models: {} },
  ]) {
    assert.throws(() => parseReport(bad), /missing replay frames/);
  }
});

test("report boundary rejects model ordering, queue rule, hash, and tuple edge cases", () => {
  for (const edit of [
    (report) => (report.models = report.models.slice(0, 2)),
    (report) =>
      (report.models = [report.models[1], report.models[0], report.models[2]]),
    (report) => (report.models[0].queue_rule = "exact"),
    (report) => (report.models[0].book_hash = "35453DAE3E299DD9"),
    (report) => (report.models[0].latency_ns = -1),
    (report) => (report.models[0].trades = -1),
    (report) => (report.models[0].rejected = -1),
    (report) => (report.models[0].mark_price = -1),
    (report) => (report.models[0].cash = Number.MAX_SAFE_INTEGER + 1),
    (report) => (report.frames[0].bids = [[100]]),
    (report) => (report.frames[0].asks = [[100, 2, 3]]),
    (report) => (report.frames[0].asks = [[0, 2]]),
    (report) => (report.frames[0].bids = [[100, 1.5]]),
    (report) =>
      (report.frames[0].trades = [{ price: 100, qty: 1, side: "hold" }]),
    (report) =>
      (report.frames[0].trades = [{ price: 100, qty: -1, side: "sell" }]),
  ]) {
    const report = structuredClone(sample);
    edit(report);
    assert.throws(() => parseReport(report), /Invalid/);
  }
});

test("display formatters format signed integers and model titles consistently", () => {
  assert.equal(format(8000), "8,000");
  assert.equal(signed(248), "+248");
  assert.equal(signed(0), "0");
  assert.equal(signed(-627), "-627");
  assert.equal(title("pessimistic"), "Pessimistic");
});

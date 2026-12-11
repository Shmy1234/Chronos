import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import ts from "typescript";

const source = readFileSync("dashboard/src/urlState.ts", "utf8");
const { outputText } = ts.transpileModule(source, {
  compilerOptions: {
    module: ts.ModuleKind.ESNext,
    target: ts.ScriptTarget.ESNext,
  },
});
const { buildQueryString, readQueryState, resolveFrameIndex } = await import(
  `data:text/javascript;base64,${Buffer.from(outputText).toString("base64")}`
);

test("query parser returns safe defaults for empty and invalid parameters", () => {
  assert.deepEqual(readQueryState(""), {
    model: "realistic",
    view: "replay",
    light: false,
    speed: 1,
    event: null,
  });
  assert.deepEqual(
    readQueryState("?model=unknown&view=other&theme=sepia&speed=9&event=abc"),
    {
      model: "realistic",
      view: "replay",
      light: false,
      speed: 1,
      event: null,
    },
  );
  assert.equal(readQueryState("?event=12.5").event, null);
  assert.equal(readQueryState("?event=9007199254740993").event, null);
});

test("query builder round-trips model, event, view, theme, and speed", () => {
  const query = buildQueryString({
    model: "optimistic",
    event: 320,
    view: "methodology",
    light: true,
    speed: 4,
  });
  assert.deepEqual(readQueryState(`?${query}`), {
    model: "optimistic",
    event: 320,
    view: "methodology",
    light: true,
    speed: 4,
  });
});

test("frame index resolution clamps bounds and snaps to next sampled frame", () => {
  const frames = [
    { event_index: 40 },
    { event_index: 80 },
    { event_index: 120 },
  ];
  assert.equal(resolveFrameIndex([], 40), 0);
  assert.equal(resolveFrameIndex(frames, null), 2);
  assert.equal(resolveFrameIndex(frames, 0), 0);
  assert.equal(resolveFrameIndex(frames, -10), 0);
  assert.equal(resolveFrameIndex(frames, 40), 0);
  assert.equal(resolveFrameIndex(frames, 55), 1);
  assert.equal(resolveFrameIndex(frames, 120), 2);
  assert.equal(resolveFrameIndex(frames, 9999), 2);
});

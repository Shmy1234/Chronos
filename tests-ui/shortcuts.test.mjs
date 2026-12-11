import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import ts from "typescript";

const source = readFileSync("dashboard/src/shortcuts.ts", "utf8");
const { outputText } = ts.transpileModule(source, {
  compilerOptions: {
    module: ts.ModuleKind.ESNext,
    target: ts.ScriptTarget.ESNext,
  },
});
const { mapShortcut } = await import(
  `data:text/javascript;base64,${Buffer.from(outputText).toString("base64")}`
);

test("playback and model hotkeys map to expected actions", () => {
  assert.deepEqual(mapShortcut({ key: " " }), { type: "toggle-play" });
  assert.deepEqual(mapShortcut({ key: "Spacebar" }), { type: "toggle-play" });
  assert.deepEqual(mapShortcut({ key: "ArrowLeft" }), {
    type: "step",
    delta: -1,
  });
  assert.deepEqual(mapShortcut({ key: "ArrowRight" }), {
    type: "step",
    delta: 1,
  });
  assert.deepEqual(mapShortcut({ key: "Home" }), {
    type: "jump",
    target: "start",
  });
  assert.deepEqual(mapShortcut({ key: "End" }), {
    type: "jump",
    target: "end",
  });
  assert.deepEqual(mapShortcut({ key: "1" }), {
    type: "select-model",
    model: "optimistic",
  });
  assert.deepEqual(mapShortcut({ key: "2" }), {
    type: "select-model",
    model: "realistic",
  });
  assert.deepEqual(mapShortcut({ key: "3" }), {
    type: "select-model",
    model: "pessimistic",
  });
  assert.equal(mapShortcut({ key: "x" }), null);
});

test("shortcuts ignore modified keys and form controls", () => {
  assert.equal(mapShortcut({ key: " ", ctrlKey: true }), null);
  assert.equal(mapShortcut({ key: "ArrowRight", metaKey: true }), null);
  assert.equal(mapShortcut({ key: "1", altKey: true }), null);
  assert.equal(mapShortcut({ key: " ", isContentEditable: true }), null);
  for (const targetTag of ["INPUT", "TEXTAREA", "SELECT", "input"]) {
    assert.equal(mapShortcut({ key: "ArrowRight", targetTag }), null);
    assert.equal(mapShortcut({ key: " ", targetTag }), null);
    assert.equal(mapShortcut({ key: "1", targetTag }), null);
  }
  assert.equal(mapShortcut({ key: " ", targetTag: "BUTTON" }), null);
  assert.equal(mapShortcut({ key: " ", targetTag: "A" }), null);
  assert.deepEqual(mapShortcut({ key: "ArrowRight", targetTag: "BUTTON" }), {
    type: "step",
    delta: 1,
  });
});

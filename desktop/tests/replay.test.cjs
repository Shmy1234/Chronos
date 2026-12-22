const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { test } = require("node:test");
const vm = require("node:vm");
const source = readFileSync("desktop/ui/app.js", "utf8");

function setup() {
  const nodes = {};
  function field(id) {
    return nodes[id] ??= {
      value: "", rows: [],
      addEventListener(name, fn) { this[name] = fn; },
      appendChild(row) { this.rows.push(row); },
      replaceChildren() { this.rows = []; },
    };
  }
  const pending = [];
  const invoke = (name) => {
    assert.equal(name, "run_local_replay");
    return new Promise((resolve, reject) => pending.push({resolve, reject}));
  };
  const context = vm.createContext({
    document: { getElementById: field, createElement: () => ({}) },
    window: { __TAURI__: { core: { invoke } } },
  });
  vm.runInContext(source, context);
  vm.runInContext('authToken = "fixture"', context);
  function edit(id, value) {
    field(id).value = value;
    field(id).input?.();
  }
  function cleared() {
    assert.equal(field("models-body").rows.length, 0);
    assert.equal(field("push-btn").disabled, true);
    assert.equal(vm.runInContext("lastReport", context), null);
    assert.doesNotMatch(field("run-status").textContent, /Completed|old error/);
  }
  return {field, edit, cleared, pending, run: field("run-btn").click};
}

const report = {event_count: 2000, engine: "native", models: [{name: "pessimistic"}]};
for (const id of ["csv-path", "seed", "events"]) {
  test(id + " invalidates pending and completed results", async () => {
    const {field, edit, cleared, pending, run} = setup();
    const first = run();
    assert.equal(field("run-btn").disabled, true);
    edit(id, "12");
    cleared();
    edit(id, "");
    pending.shift().resolve(report);
    await first;
    cleared();
    assert.match(field("run-status").textContent, /Inputs changed/);
    assert.equal(field("run-btn").disabled, false);
    const retry = run();
    pending.shift().resolve(report);
    await retry;
    assert.equal(field("models-body").rows.length, 1);
    assert.equal(field("push-btn").disabled, false);
    edit(id, "13");
    cleared();
  });
}

test("obsolete failure, malformed CSV and successful retry", async () => {
  const {field, edit, cleared, pending, run} = setup();
  const first = run();
  edit("csv-path", "bad.csv");
  pending.shift().reject("old error");
  await first;
  cleared();
  const failed = run();
  pending.shift().reject("Invalid Chronos CSV");
  await failed;
  cleared();
  assert.equal(field("run-status").textContent, "Invalid Chronos CSV");
  edit("csv-path", "good.csv");
  const retry = run();
  pending.shift().resolve(report);
  await retry;
  assert.match(field("run-status").textContent, /Completed 2000/);
  const again = run();
  cleared();
  pending.shift().reject("Invalid Chronos CSV");
  await again;
  cleared();
});

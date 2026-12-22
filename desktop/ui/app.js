const invoke = window.__TAURI__?.core?.invoke;

let lastReport = null;
let deviceCode = null;
let authToken = null;

const runBtn = document.getElementById("run-btn");
const pushBtn = document.getElementById("push-btn");
const deviceBtn = document.getElementById("device-btn");
const pollBtn = document.getElementById("poll-btn");
const runStatus = document.getElementById("run-status");
const deviceStatus = document.getElementById("device-status");
const authStatus = document.getElementById("auth-status");
const modelsBody = document.getElementById("models-body");

function renderReport(report) {
  modelsBody.innerHTML = "";
  for (const m of report.models) {
    const tr = document.createElement("tr");
    tr.innerHTML = `<td>${m.name}</td><td>${m.latency_ns / 1000}</td><td>${m.queue_rule}</td><td>${m.fills}</td><td>${m.pnl}</td><td>${m.book_hash}</td>`;
    modelsBody.appendChild(tr);
  }
}

let revision = 0;

function invalidateReplay() {
  revision++;
  lastReport = null;
  modelsBody.replaceChildren();
  pushBtn.disabled = true;
  runStatus.textContent = "Inputs changed. Run local replay again.";
}

for (const id of ["csv-path", "seed", "events"]) {
  document.getElementById(id).addEventListener("input", invalidateReplay);
}

runBtn.addEventListener("click", async () => {
  invalidateReplay();
  const current = revision;
  if (!invoke) {
    runStatus.textContent = "Tauri runtime unavailable.";
    return;
  }
  const seed = Number(document.getElementById("seed").value || "7");
  const events = Number(document.getElementById("events").value || "2000");
  const csvPath = document.getElementById("csv-path").value.trim() || null;
  runBtn.disabled = true;
  runStatus.textContent = "Running local Chronos engine sidecar...";
  try {
    const report = await invoke("run_local_replay", { seed, events, csvPath, engine: "auto" });
    if (current !== revision) return;
    renderReport(report);
    lastReport = report;
    runStatus.textContent = `Completed ${report.event_count} simulated events (${report.engine} engine).`;
    pushBtn.disabled = !authToken;
  } catch (err) {
    if (current === revision) runStatus.textContent = String(err);
  } finally {
    runBtn.disabled = false;
  }
});

deviceBtn.addEventListener("click", async () => {
  if (!invoke) return;
  const siteUrl = document.getElementById("site-url").value.trim();
  try {
    const res = await invoke("start_device_signin", { siteUrl });
    deviceCode = res.deviceCode;
    deviceStatus.textContent = `Code: ${res.userCode} — approve it at ${siteUrl}${res.verificationPath}`;
    pollBtn.disabled = false;
  } catch (err) {
    deviceStatus.textContent = String(err);
  }
});

pollBtn.addEventListener("click", async () => {
  if (!invoke || !deviceCode) return;
  const siteUrl = document.getElementById("site-url").value.trim();
  try {
    const res = await invoke("poll_device_token", { siteUrl, deviceCode });
    if (res.status === "approved" && res.token) {
      authToken = res.token;
      authStatus.textContent = "Signed in";
      deviceStatus.textContent = "Device paired successfully.";
      pushBtn.disabled = !lastReport;
    } else {
      deviceStatus.textContent = `Status: ${res.status}. Approve the code on the website first.`;
    }
  } catch (err) {
    deviceStatus.textContent = String(err);
  }
});

pushBtn.addEventListener("click", async () => {
  if (!invoke || !authToken || !lastReport) return;
  const siteUrl = document.getElementById("site-url").value.trim();
  const current = revision;
  const title = `Desktop replay (seed ${lastReport.seed ?? "csv"}, ${lastReport.event_count} events)`;
  runStatus.textContent = "Pushing run to library...";
  try {
    const res = await invoke("push_run_to_library", {
      siteUrl,
      token: authToken,
      title,
      report: lastReport,
    });
    if (current !== revision) return;
    runStatus.textContent = `Pushed to library as ${res.runId}.`;
  } catch (err) {
    if (current === revision) runStatus.textContent = String(err);
  }
});

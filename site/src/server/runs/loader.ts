import fs from "node:fs";
import path from "node:path";
import { eq } from "drizzle-orm";
import { db, ensureDbReady, schema } from "@/server/db";
import type { RunPayload, RunSummary } from "./types";

function runsDir(): string {
  return path.join(process.cwd(), "data", "runs");
}

export function loadSeededPayloadsFromDisk(): RunPayload[] {
  const dir = runsDir();
  if (!fs.existsSync(dir)) {
    return [];
  }
  return fs
    .readdirSync(dir)
    .filter((file) => file.endsWith(".json") && file !== "manifest.json")
    .sort()
    .map((file) => JSON.parse(fs.readFileSync(path.join(dir, file), "utf-8")) as RunPayload);
}

export async function ensureRunsSeeded(): Promise<void> {
  await ensureDbReady();
  const existing = await db.select({ id: schema.runs.id }).from(schema.runs).limit(1);
  if (existing.length > 0) {
    return;
  }
  const payloads = loadSeededPayloadsFromDisk();
  for (const run of payloads) {
    const opt = run.models[0];
    const real = run.models[1];
    const pess = run.models[2];
    if (!opt || !real || !pess) {
      continue;
    }
    await db
      .insert(schema.runs)
      .values({
        id: run.id,
        title: run.title,
        summary: run.summary,
        seed: run.seed,
        eventCount: run.event_count,
        engine: run.engine,
        classification: run.classification,
        source: "seeded",
        firstDiffEvent: run.first_diff_event,
        firstDiffTsNs: run.first_diff_ts_ns,
        optPnl: opt.pnl,
        realPnl: real.pnl,
        pessPnl: pess.pnl,
        optPessSpread: run.opt_pess_spread,
        bookHash: opt.book_hash,
        trades: opt.trades,
        rejected: opt.rejected,
        payload: run,
      })
      .onConflictDoNothing();
  }
}

export async function listRunSummaries(): Promise<RunSummary[]> {
  await ensureRunsSeeded();
  const rows = await db.select().from(schema.runs);
  return rows
    .map((row) => ({
      id: row.id,
      title: row.title,
      summary: row.summary,
      seed: row.seed,
      eventCount: row.eventCount,
      engine: row.engine,
      classification: row.classification,
      source: row.source,
      firstDiffEvent: row.firstDiffEvent,
      firstDiffTsNs: row.firstDiffTsNs,
      optPnl: row.optPnl,
      realPnl: row.realPnl,
      pessPnl: row.pessPnl,
      optPessSpread: row.optPessSpread,
      bookHash: row.bookHash,
      trades: row.trades,
      rejected: row.rejected,
    }))
    .sort((a, b) => (a.seed ?? 999) - (b.seed ?? 999) || a.eventCount - b.eventCount);
}

export async function getRunPayload(runId: string): Promise<RunPayload | null> {
  await ensureRunsSeeded();
  const [row] = await db.select().from(schema.runs).where(eq(schema.runs.id, runId)).limit(1);
  if (!row) {
    return null;
  }
  return row.payload as RunPayload;
}

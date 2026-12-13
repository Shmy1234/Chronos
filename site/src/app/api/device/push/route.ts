import crypto from "node:crypto";
import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { z } from "zod";
import { db, ensureDbReady, schema } from "@/server/db";
import { ensureUserWorkspace } from "@/server/runs/seed";
import type { RunPayload } from "@/server/runs/types";

const pushSchema = z.object({
  title: z.string().min(1).max(120),
  summary: z.string().max(240).optional(),
  report: z.object({
    schema_version: z.number(),
    seed: z.number().nullable(),
    event_count: z.number().int().positive(),
    engine: z.string(),
    classification: z.string(),
    models: z.array(z.any()).min(3),
    frames: z.array(z.any()).min(1),
  }),
});

export async function POST(request: Request) {
  await ensureDbReady();
  const authHeader = request.headers.get("authorization") || "";
  const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";
  if (!token) {
    return NextResponse.json({ error: "Missing device token" }, { status: 401 });
  }

  const [device] = await db
    .select()
    .from(schema.deviceCodes)
    .where(eq(schema.deviceCodes.token, token))
    .limit(1);

  if (!device || !device.userId) {
    return NextResponse.json({ error: "Invalid device token" }, { status: 401 });
  }

  const parsed = pushSchema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid replay payload" }, { status: 400 });
  }

  const [owner] = await db
    .select()
    .from(schema.user)
    .where(eq(schema.user.id, device.userId))
    .limit(1);

  if (!owner || owner.isGuest) {
    return NextResponse.json({ error: "Guest accounts cannot push runs" }, { status: 403 });
  }

  const workspaceId = await ensureUserWorkspace(owner.id, owner.name);
  const runId = `desktop-${crypto.randomUUID().slice(0, 10)}`;
  const report = parsed.data.report;
  const opt = report.models[0];
  const real = report.models[1];
  const pess = report.models[2];

  const payload: RunPayload = {
    id: runId,
    title: parsed.data.title,
    summary: parsed.data.summary || "Pushed manually from Chronos Desktop.",
    schema_version: report.schema_version,
    seed: report.seed,
    event_count: report.event_count,
    engine: report.engine,
    classification: report.classification,
    first_diff_event: null,
    first_diff_ts_ns: null,
    opt_pess_spread: opt.pnl - pess.pnl,
    models: report.models,
    frames: report.frames,
  };

  await db.insert(schema.runs).values({
    id: runId,
    title: payload.title,
    summary: payload.summary,
    seed: payload.seed,
    eventCount: payload.event_count,
    engine: payload.engine,
    classification: payload.classification,
    source: "desktop",
    ownerId: owner.id,
    firstDiffEvent: null,
    firstDiffTsNs: null,
    optPnl: opt.pnl,
    realPnl: real.pnl,
    pessPnl: pess.pnl,
    optPessSpread: payload.opt_pess_spread,
    bookHash: String(opt.book_hash),
    trades: Number(opt.trades),
    rejected: Number(opt.rejected),
    payload,
  });

  const itemId = `itm-${crypto.randomUUID().slice(0, 12)}`;
  await db.insert(schema.libraryItems).values({
    id: itemId,
    workspaceId,
    folderId: null,
    runId,
    kind: "replay",
    name: payload.title,
    starred: false,
  });

  return NextResponse.json({ ok: true, runId, itemId }, { status: 201 });
}

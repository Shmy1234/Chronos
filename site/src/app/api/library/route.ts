import crypto from "node:crypto";
import { and, desc, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/server/auth/session";
import { db, ensureDbReady, schema } from "@/server/db";
import { ensureRunsSeeded } from "@/server/runs/loader";

const createItemSchema = z.object({
  runId: z.string().min(1),
  folderId: z.string().nullable().optional(),
  name: z.string().min(1).max(120),
  kind: z.enum(["replay", "series", "forecast"]).optional(),
});

const patchItemSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1).max(120).optional(),
  folderId: z.string().nullable().optional(),
  starred: z.boolean().optional(),
  touchOpened: z.boolean().optional(),
});

export async function GET() {
  await ensureDbReady();
  await ensureRunsSeeded();
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Sign in required" }, { status: 401 });
  }

  const folders = await db
    .select()
    .from(schema.folders)
    .where(eq(schema.folders.workspaceId, user.workspaceId));

  const items = await db
    .select({
      id: schema.libraryItems.id,
      folderId: schema.libraryItems.folderId,
      runId: schema.libraryItems.runId,
      kind: schema.libraryItems.kind,
      name: schema.libraryItems.name,
      starred: schema.libraryItems.starred,
      lastOpenedAt: schema.libraryItems.lastOpenedAt,
      updatedAt: schema.libraryItems.updatedAt,
      seed: schema.runs.seed,
      eventCount: schema.runs.eventCount,
      optPnl: schema.runs.optPnl,
      realPnl: schema.runs.realPnl,
      pessPnl: schema.runs.pessPnl,
      optPessSpread: schema.runs.optPessSpread,
      bookHash: schema.runs.bookHash,
      source: schema.runs.source,
    })
    .from(schema.libraryItems)
    .innerJoin(schema.runs, eq(schema.libraryItems.runId, schema.runs.id))
    .where(eq(schema.libraryItems.workspaceId, user.workspaceId))
    .orderBy(desc(schema.libraryItems.lastOpenedAt));

  return NextResponse.json({
    workspaceId: user.workspaceId,
    readOnly: user.readOnly,
    folders,
    items,
  });
}

export async function POST(request: Request) {
  await ensureDbReady();
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Sign in required" }, { status: 401 });
  }
  if (user.readOnly) {
    return NextResponse.json(
      { error: "Guest workspace is read-only. Create an account to save items." },
      { status: 403 }
    );
  }
  const parsed = createItemSchema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid library item payload" }, { status: 400 });
  }

  const id = `itm-${crypto.randomUUID().slice(0, 12)}`;
  await db.insert(schema.libraryItems).values({
    id,
    workspaceId: user.workspaceId,
    folderId: parsed.data.folderId ?? null,
    runId: parsed.data.runId,
    kind: parsed.data.kind ?? "replay",
    name: parsed.data.name,
    starred: false,
  });

  return NextResponse.json({ ok: true, id }, { status: 201 });
}

export async function PATCH(request: Request) {
  await ensureDbReady();
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Sign in required" }, { status: 401 });
  }
  if (user.readOnly) {
    return NextResponse.json(
      { error: "Guest workspace is read-only. Sign up to edit your library." },
      { status: 403 }
    );
  }

  const parsed = patchItemSchema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid update payload" }, { status: 400 });
  }

  const updates: Record<string, unknown> = { updatedAt: new Date() };
  if (parsed.data.name !== undefined) updates.name = parsed.data.name;
  if (parsed.data.folderId !== undefined) updates.folderId = parsed.data.folderId;
  if (parsed.data.starred !== undefined) updates.starred = parsed.data.starred;
  if (parsed.data.touchOpened) updates.lastOpenedAt = new Date();

  await db
    .update(schema.libraryItems)
    .set(updates)
    .where(
      and(
        eq(schema.libraryItems.id, parsed.data.id),
        eq(schema.libraryItems.workspaceId, user.workspaceId)
      )
    );

  return NextResponse.json({ ok: true });
}

export async function DELETE(request: Request) {
  await ensureDbReady();
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Sign in required" }, { status: 401 });
  }
  if (user.readOnly) {
    return NextResponse.json(
      { error: "Guest workspace is read-only." },
      { status: 403 }
    );
  }

  const url = new URL(request.url);
  const id = url.searchParams.get("id");
  if (!id) {
    return NextResponse.json({ error: "Missing item id" }, { status: 400 });
  }

  const [existing] = await db
    .select()
    .from(schema.libraryItems)
    .where(
      and(
        eq(schema.libraryItems.id, id),
        eq(schema.libraryItems.workspaceId, user.workspaceId)
      )
    )
    .limit(1);

  if (!existing) {
    return NextResponse.json({ error: "Item not found" }, { status: 404 });
  }

  await db.delete(schema.libraryItems).where(eq(schema.libraryItems.id, id));
  return NextResponse.json({ ok: true, deleted: existing });
}

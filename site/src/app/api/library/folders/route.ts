import crypto from "node:crypto";
import { and, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/server/auth/session";
import { db, ensureDbReady, schema } from "@/server/db";

const createFolderSchema = z.object({
  name: z.string().min(1).max(80),
  parentId: z.string().nullable().optional(),
});

const patchFolderSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1).max(80),
});

export async function POST(request: Request) {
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

  const parsed = createFolderSchema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid folder name" }, { status: 400 });
  }

  const id = `fld-${crypto.randomUUID().slice(0, 12)}`;
  await db.insert(schema.folders).values({
    id,
    workspaceId: user.workspaceId,
    parentId: parsed.data.parentId ?? null,
    name: parsed.data.name.trim(),
  });

  return NextResponse.json({ ok: true, id }, { status: 201 });
}

export async function PATCH(request: Request) {
  await ensureDbReady();
  const user = await getCurrentUser();
  if (!user || user.readOnly) {
    return NextResponse.json({ error: "Not permitted" }, { status: 403 });
  }

  const parsed = patchFolderSchema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid folder update" }, { status: 400 });
  }

  await db
    .update(schema.folders)
    .set({ name: parsed.data.name.trim(), updatedAt: new Date() })
    .where(
      and(
        eq(schema.folders.id, parsed.data.id),
        eq(schema.folders.workspaceId, user.workspaceId)
      )
    );

  return NextResponse.json({ ok: true });
}

export async function DELETE(request: Request) {
  await ensureDbReady();
  const user = await getCurrentUser();
  if (!user || user.readOnly) {
    return NextResponse.json({ error: "Not permitted" }, { status: 403 });
  }

  const id = new URL(request.url).searchParams.get("id");
  if (!id) {
    return NextResponse.json({ error: "Missing folder id" }, { status: 400 });
  }

  await db
    .delete(schema.folders)
    .where(
      and(eq(schema.folders.id, id), eq(schema.folders.workspaceId, user.workspaceId))
    );

  return NextResponse.json({ ok: true });
}

import crypto from "node:crypto";
import { eq } from "drizzle-orm";
import { db, ensureDbReady, schema } from "@/server/db";
import { ensureRunsSeeded } from "./loader";

export const GUEST_USER_ID = "guest-chronos-user";
export const GUEST_EMAIL = "guest@chronos.local";
export const GUEST_WORKSPACE_ID = "ws-guest-chronos";

export async function ensureGuestWorkspace(reset = false): Promise<void> {
  await ensureDbReady();
  await ensureRunsSeeded();

  await db
    .insert(schema.user)
    .values({
      id: GUEST_USER_ID,
      name: "Guest researcher",
      email: GUEST_EMAIL,
      emailVerified: true,
      role: "guest",
      isGuest: true,
    })
    .onConflictDoNothing();

  await db
    .insert(schema.workspaces)
    .values({
      id: GUEST_WORKSPACE_ID,
      ownerId: GUEST_USER_ID,
      name: "Chronos demo workspace",
      readOnly: true,
    })
    .onConflictDoNothing();

  if (reset) {
    await db.delete(schema.libraryItems).where(eq(schema.libraryItems.workspaceId, GUEST_WORKSPACE_ID));
    await db.delete(schema.folders).where(eq(schema.folders.workspaceId, GUEST_WORKSPACE_ID));
  }

  const existingFolders = await db
    .select({ id: schema.folders.id })
    .from(schema.folders)
    .where(eq(schema.folders.workspaceId, GUEST_WORKSPACE_ID))
    .limit(1);

  if (existingFolders.length > 0) {
    return;
  }

  const folderSeed = [
    { id: "fld-guest-start", parentId: null, name: "Getting started" },
    { id: "fld-guest-sensitivity", parentId: null, name: "Multi-seed sensitivity" },
    { id: "fld-guest-extended", parentId: "fld-guest-sensitivity", name: "Extended 8k sessions" },
  ];

  for (const folder of folderSeed) {
    await db
      .insert(schema.folders)
      .values({
        id: folder.id,
        workspaceId: GUEST_WORKSPACE_ID,
        parentId: folder.parentId,
        name: folder.name,
      })
      .onConflictDoNothing();
  }

  const itemsSeed = [
    { id: "itm-guest-1", folderId: "fld-guest-start", runId: "seed-7-2000", name: "Seed 7 wide divergence", starred: true },
    { id: "itm-guest-2", folderId: "fld-guest-start", runId: "seed-1-2000", name: "Seed 1 standard replay", starred: true },
    { id: "itm-guest-3", folderId: "fld-guest-start", runId: "seed-7-500", name: "Seed 7 quick fixture", starred: false },
    { id: "itm-guest-4", folderId: "fld-guest-sensitivity", runId: "seed-3-2000", name: "Seed 3 bursty arrivals", starred: false },
    { id: "itm-guest-5", folderId: "fld-guest-sensitivity", runId: "seed-4-2000", name: "Seed 4 trend drift", starred: false },
    { id: "itm-guest-6", folderId: "fld-guest-sensitivity", runId: "seed-5-2000", name: "Seed 5 heavy cancels", starred: false },
    { id: "itm-guest-7", folderId: "fld-guest-extended", runId: "seed-7-8000", name: "Seed 7 extended session", starred: true },
    { id: "itm-guest-8", folderId: "fld-guest-extended", runId: "seed-1-8000", name: "Seed 1 extended session", starred: false },
  ];

  for (const item of itemsSeed) {
    await db
      .insert(schema.libraryItems)
      .values({
        id: item.id,
        workspaceId: GUEST_WORKSPACE_ID,
        folderId: item.folderId,
        runId: item.runId,
        kind: "replay",
        name: item.name,
        starred: item.starred,
      })
      .onConflictDoNothing();
  }
}

export async function ensureUserWorkspace(userId: string, userName: string): Promise<string> {
  await ensureDbReady();
  await ensureRunsSeeded();

  if (userId === GUEST_USER_ID) {
    await ensureGuestWorkspace(false);
    return GUEST_WORKSPACE_ID;
  }

  const [existing] = await db
    .select()
    .from(schema.workspaces)
    .where(eq(schema.workspaces.ownerId, userId))
    .limit(1);

  if (existing) {
    return existing.id;
  }

  const workspaceId = `ws-${crypto.randomUUID().slice(0, 12)}`;
  await db.insert(schema.workspaces).values({
    id: workspaceId,
    ownerId: userId,
    name: `${userName}'s workspace`,
    readOnly: false,
  });

  const starterFolderId = `fld-${crypto.randomUUID().slice(0, 12)}`;
  await db.insert(schema.folders).values({
    id: starterFolderId,
    workspaceId,
    parentId: null,
    name: "Getting started",
  });

  const starterRuns = [
    { runId: "seed-7-2000", name: "Seed 7 wide divergence", starred: true },
    { runId: "seed-1-2000", name: "Seed 1 standard replay", starred: false },
    { runId: "seed-7-500", name: "Seed 7 quick fixture", starred: false },
  ];

  for (const starter of starterRuns) {
    await db.insert(schema.libraryItems).values({
      id: `itm-${crypto.randomUUID().slice(0, 12)}`,
      workspaceId,
      folderId: starterFolderId,
      runId: starter.runId,
      kind: "replay",
      name: starter.name,
      starred: starter.starred,
    });
  }

  return workspaceId;
}

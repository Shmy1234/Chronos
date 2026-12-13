import { desc, eq } from "drizzle-orm";
import { LibraryBrowser } from "@/components/library/library-browser";
import { getCurrentUser } from "@/server/auth/session";
import { db, schema } from "@/server/db";

export const metadata = {
  title: "Folder",
};

export default async function LibraryFolderPage({
  params,
}: {
  params: Promise<{ folderId: string }>;
}) {
  const { folderId } = await params;
  const user = await getCurrentUser();
  if (!user) return null;

  const [folders, rawItems] = await Promise.all([
    db.select().from(schema.folders).where(eq(schema.folders.workspaceId, user.workspaceId)),
    db
      .select({
        id: schema.libraryItems.id,
        folderId: schema.libraryItems.folderId,
        runId: schema.libraryItems.runId,
        kind: schema.libraryItems.kind,
        name: schema.libraryItems.name,
        starred: schema.libraryItems.starred,
        lastOpenedAt: schema.libraryItems.lastOpenedAt,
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
      .orderBy(desc(schema.libraryItems.lastOpenedAt)),
  ]);

  const items = rawItems.map((row) => ({
    ...row,
    lastOpenedAt: row.lastOpenedAt.toISOString(),
  }));

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold text-text">Replay library</h1>
      <LibraryBrowser
        initialFolders={folders}
        initialItems={items}
        currentFolderId={folderId}
        readOnly={user.readOnly}
      />
    </div>
  );
}

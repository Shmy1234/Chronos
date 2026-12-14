"use client";

import {
  ChevronRight,
  Copy,
  Folder,
  FolderPlus,
  Grid,
  List,
  Pencil,
  Star,
  Trash2,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { MotionButton } from "@/components/ui/motion-button";

export interface LibraryFolder {
  id: string;
  parentId: string | null;
  name: string;
}

export interface LibraryItemRow {
  id: string;
  folderId: string | null;
  runId: string;
  kind: string;
  name: string;
  starred: boolean;
  lastOpenedAt: string;
  seed: number | null;
  eventCount: number;
  optPnl: number;
  realPnl: number;
  pessPnl: number;
  optPessSpread: number;
  bookHash: string;
  source: string;
}

export function LibraryBrowser({
  initialFolders,
  initialItems,
  currentFolderId = null,
  readOnly,
}: {
  initialFolders: LibraryFolder[];
  initialItems: LibraryItemRow[];
  currentFolderId?: string | null;
  readOnly: boolean;
}) {
  const router = useRouter();
  const [folders, setFolders] = useState(initialFolders);
  const [items, setItems] = useState(initialItems);
  const [view, setView] = useState<"grid" | "list">("grid");
  const [filter, setFilter] = useState<"all" | "starred" | "recent">("all");
  const [newFolderName, setNewFolderName] = useState("");
  const [showNewFolder, setShowNewFolder] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingName, setEditingName] = useState("");
  const [undoItem, setUndoItem] = useState<LibraryItemRow | null>(null);
  const [statusMsg, setStatusMsg] = useState("");

  const breadcrumbs: LibraryFolder[] = [];
  let cursor = currentFolderId;
  while (cursor) {
    const found = folders.find((f) => f.id === cursor);
    if (!found) break;
    breadcrumbs.unshift(found);
    cursor = found.parentId;
  }

  const visibleFolders =
    filter === "all" ? folders.filter((f) => f.parentId === currentFolderId) : [];

  const visibleItems = items.filter((item) => {
    if (filter === "starred") return item.starred;
    if (filter === "recent") return true;
    return item.folderId === currentFolderId;
  });

  async function toggleStar(item: LibraryItemRow) {
    if (readOnly) {
      setStatusMsg("Guest workspace is read-only. Create an account to star or edit runs.");
      return;
    }
    const next = !item.starred;
    setItems((prev) => prev.map((row) => (row.id === item.id ? { ...row, starred: next } : row)));
    await fetch("/api/library", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: item.id, starred: next }),
    });
  }

  async function createFolder(e: React.FormEvent) {
    e.preventDefault();
    if (!newFolderName.trim() || readOnly) return;
    const res = await fetch("/api/library/folders", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: newFolderName.trim(), parentId: currentFolderId }),
    });
    if (res.ok) {
      const data = await res.json();
      setFolders((prev) => [
        ...prev,
        { id: data.id, parentId: currentFolderId, name: newFolderName.trim() },
      ]);
      setNewFolderName("");
      setShowNewFolder(false);
    }
  }

  async function saveRename(itemId: string) {
    if (!editingName.trim() || readOnly) {
      setEditingId(null);
      return;
    }
    setItems((prev) =>
      prev.map((row) => (row.id === itemId ? { ...row, name: editingName.trim() } : row))
    );
    setEditingId(null);
    await fetch("/api/library", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: itemId, name: editingName.trim() }),
    });
  }

  async function moveItem(itemId: string, targetFolderId: string | null) {
    if (readOnly) return;
    setItems((prev) =>
      prev.map((row) => (row.id === itemId ? { ...row, folderId: targetFolderId } : row))
    );
    await fetch("/api/library", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: itemId, folderId: targetFolderId }),
    });
    setStatusMsg("Moved replay.");
  }

  async function deleteItem(item: LibraryItemRow) {
    if (readOnly) return;
    setItems((prev) => prev.filter((row) => row.id !== item.id));
    setUndoItem(item);
    await fetch(`/api/library?id=${encodeURIComponent(item.id)}`, { method: "DELETE" });
  }

  async function undoDelete() {
    if (!undoItem || readOnly) return;
    const res = await fetch("/api/library", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        runId: undoItem.runId,
        folderId: undoItem.folderId,
        name: undoItem.name,
        kind: "replay",
      }),
    });
    if (res.ok) {
      const data = await res.json();
      setItems((prev) => [{ ...undoItem, id: data.id }, ...prev]);
      setUndoItem(null);
    }
  }

  return (
    <div className="space-y-5">
      {readOnly ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-divider bg-surface px-4 py-3 text-sm">
          <p className="text-secondary">
            Viewing the shared read-only demo library. Sign up to organize folders, rename replays, or push desktop runs.
          </p>
          <MotionButton
            type="button"
            variant="secondary"
            icon={<Copy className="h-4 w-4" />}
            onClick={() => router.push("/sign-up")}
          >
            Duplicate to my workspace
          </MotionButton>
        </div>
      ) : null}

      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-divider pb-3">
        <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1 text-sm">
          <Link href="/app/library" className="font-medium text-text hover:text-accent">
            Library
          </Link>
          {breadcrumbs.map((crumb) => (
            <span key={crumb.id} className="inline-flex items-center gap-1">
              <ChevronRight className="h-4 w-4 text-secondary" />
              <Link href={`/app/library/${crumb.id}`} className="text-text hover:text-accent">
                {crumb.name}
              </Link>
            </span>
          ))}
        </nav>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-md border border-divider bg-surface p-0.5 text-xs">
            {(["all", "recent", "starred"] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setFilter(tab)}
                className={`min-h-9 rounded px-3 capitalize transition-colors ${
                  filter === tab ? "bg-surface-2 font-medium text-accent" : "text-secondary hover:text-text"
                }`}
              >
                {tab}
              </button>
            ))}
          </div>

          {!readOnly ? (
            <MotionButton
              type="button"
              variant="secondary"
              onClick={() => setShowNewFolder((v) => !v)}
              icon={<FolderPlus className="h-4 w-4" />}
            >
              New folder
            </MotionButton>
          ) : null}

          <div className="inline-flex rounded-md border border-divider bg-surface p-0.5">
            <button
              type="button"
              onClick={() => setView("grid")}
              aria-label="Grid view"
              className={`inline-flex h-9 w-9 items-center justify-center rounded ${
                view === "grid" ? "bg-surface-2 text-accent" : "text-secondary"
              }`}
            >
              <Grid className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setView("list")}
              aria-label="List view"
              className={`inline-flex h-9 w-9 items-center justify-center rounded ${
                view === "list" ? "bg-surface-2 text-accent" : "text-secondary"
              }`}
            >
              <List className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>

      {showNewFolder && !readOnly ? (
        <form onSubmit={createFolder} className="flex flex-wrap items-center gap-2">
          <input
            type="text"
            value={newFolderName}
            onChange={(e) => setNewFolderName(e.target.value)}
            placeholder="Folder name"
            aria-label="New folder name"
            className="min-h-11 rounded-md border border-divider bg-surface px-3 text-sm text-text"
          />
          <MotionButton type="submit">Create folder</MotionButton>
        </form>
      ) : null}

      {undoItem ? (
        <div className="flex items-center justify-between rounded-md border border-divider bg-surface px-4 py-2.5 text-sm">
          <span>Removed &ldquo;{undoItem.name}&rdquo;.</span>
          <button type="button" onClick={undoDelete} className="font-medium text-accent underline">
            Undo
          </button>
        </div>
      ) : null}

      {statusMsg ? <p className="text-xs text-secondary">{statusMsg}</p> : null}

      {visibleFolders.length > 0 ? (
        <section aria-label="Folders" className="space-y-2">
          <h2 className="text-sm font-medium text-secondary">Folders</h2>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {visibleFolders.map((folder) => (
              <Link
                key={folder.id}
                href={`/app/library/${folder.id}`}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  const itemId = e.dataTransfer.getData("text/plain");
                  if (itemId) moveItem(itemId, folder.id);
                }}
                className="flex min-h-14 items-center gap-3 rounded-md border border-divider bg-surface px-4 py-3 text-sm font-medium text-text transition-colors hover:bg-surface-2"
              >
                <Folder className="h-4 w-4 shrink-0 text-accent" />
                <span className="truncate">{folder.name}</span>
              </Link>
            ))}
          </div>
        </section>
      ) : null}

      <section aria-label="Replays" className="space-y-2">
        <h2 className="text-sm font-medium text-secondary">
          {filter === "recent" ? "Recent replays" : filter === "starred" ? "Starred replays" : "Replays"}
        </h2>

        {visibleItems.length === 0 ? (
          <div className="rounded-md border border-divider bg-surface p-6 text-sm text-secondary">
            <p>No replays in this view yet.</p>
            <Link href="/app/replays" className="mt-2 inline-block font-medium text-accent underline">
              Browse the seeded replay grid
            </Link>
          </div>
        ) : view === "grid" ? (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {visibleItems.map((item) => (
              <article
                key={item.id}
                draggable={!readOnly}
                onDragStart={(e) => e.dataTransfer.setData("text/plain", item.id)}
                className="flex flex-col justify-between gap-3 rounded-md border border-divider bg-surface p-4"
              >
                <div className="flex items-start justify-between gap-2">
                  {editingId === item.id ? (
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        saveRename(item.id);
                      }}
                      className="flex flex-1 gap-1"
                    >
                      <input
                        type="text"
                        autoFocus
                        value={editingName}
                        onChange={(e) => setEditingName(e.target.value)}
                        className="w-full rounded border border-divider bg-bg px-2 py-1 text-sm text-text"
                      />
                      <button type="submit" className="text-xs font-medium text-accent">
                        Save
                      </button>
                    </form>
                  ) : (
                    <Link
                      href={`/app/replays/${item.runId}`}
                      className="font-display text-base font-medium text-text hover:text-accent"
                    >
                      {item.name}
                    </Link>
                  )}

                  <button
                    type="button"
                    onClick={() => toggleStar(item)}
                    aria-label={item.starred ? `Unstar ${item.name}` : `Star ${item.name}`}
                    className="inline-flex h-8 w-8 items-center justify-center rounded text-secondary hover:bg-surface-2"
                  >
                    <Star
                      className={`h-4 w-4 ${item.starred ? "fill-accent text-accent" : ""}`}
                    />
                  </button>
                </div>

                <dl className="grid grid-cols-3 gap-2 border-y border-divider py-2 text-xs tabular-nums">
                  <div>
                    <dt className="text-secondary">Events</dt>
                    <dd className="font-mono text-text">{item.eventCount.toLocaleString("en-US")}</dd>
                  </div>
                  <div>
                    <dt className="text-secondary">Real P&amp;L</dt>
                    <dd className="font-mono text-text">{item.realPnl}</dd>
                  </div>
                  <div>
                    <dt className="text-secondary">Opt-Pess</dt>
                    <dd className="font-mono text-accent">{item.optPessSpread}</dd>
                  </div>
                </dl>

                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-mono text-secondary">{item.bookHash.slice(0, 8)}</span>
                  <div className="flex items-center gap-1">
                    {!readOnly ? (
                      <>
                        <select
                          aria-label={`Move ${item.name} to folder`}
                          value={item.folderId || ""}
                          onChange={(e) => moveItem(item.id, e.target.value || null)}
                          className="rounded border border-divider bg-bg px-1.5 py-1 text-xs text-secondary"
                        >
                          <option value="">Root</option>
                          {folders.map((f) => (
                            <option key={f.id} value={f.id}>
                              {f.name}
                            </option>
                          ))}
                        </select>
                        <button
                          type="button"
                          aria-label={`Rename ${item.name}`}
                          onClick={() => {
                            setEditingId(item.id);
                            setEditingName(item.name);
                          }}
                          className="inline-flex h-8 w-8 items-center justify-center rounded text-secondary hover:bg-surface-2 hover:text-text"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          aria-label={`Delete ${item.name}`}
                          onClick={() => deleteItem(item)}
                          className="inline-flex h-8 w-8 items-center justify-center rounded text-secondary hover:bg-surface-2 hover:text-ask"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </>
                    ) : null}
                  </div>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <div className="overflow-x-auto rounded-md border border-divider bg-surface">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-divider text-xs text-secondary">
                  <th className="px-4 py-2.5 font-medium">Replay</th>
                  <th className="px-4 py-2.5 font-medium">Events</th>
                  <th className="px-4 py-2.5 font-medium">Optimistic</th>
                  <th className="px-4 py-2.5 font-medium">Realistic</th>
                  <th className="px-4 py-2.5 font-medium">Pessimistic</th>
                  <th className="px-4 py-2.5 font-medium">Book hash</th>
                  <th className="px-4 py-2.5 text-right font-medium">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-divider tabular-nums">
                {visibleItems.map((item) => (
                  <tr key={item.id} className="hover:bg-surface-2/60">
                    <td className="px-4 py-2.5 font-medium">
                      <Link href={`/app/replays/${item.runId}`} className="text-text hover:text-accent">
                        {item.name}
                      </Link>
                    </td>
                    <td className="px-4 py-2.5 font-mono text-secondary">
                      {item.eventCount.toLocaleString("en-US")}
                    </td>
                    <td className="px-4 py-2.5 font-mono">{item.optPnl}</td>
                    <td className="px-4 py-2.5 font-mono">{item.realPnl}</td>
                    <td className="px-4 py-2.5 font-mono">{item.pessPnl}</td>
                    <td className="px-4 py-2.5 font-mono text-xs text-secondary">
                      {item.bookHash.slice(0, 10)}
                    </td>
                    <td className="px-4 py-2.5 text-right">
                      <button
                        type="button"
                        onClick={() => toggleStar(item)}
                        aria-label={item.starred ? `Unstar ${item.name}` : `Star ${item.name}`}
                        className="inline-flex h-8 w-8 items-center justify-center rounded hover:bg-surface-2"
                      >
                        <Star
                          className={`h-4 w-4 ${item.starred ? "fill-accent text-accent" : "text-secondary"}`}
                        />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}

"use client";

import {
  Activity,
  BarChart3,
  Command,
  Download,
  FolderOpen,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquare,
  PanelLeftClose,
  PanelLeftOpen,
  Play,
  Settings,
  X,
} from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { AskPanel } from "@/components/ai/ask-panel";
import { ChronosLogo } from "@/components/brand/chronos-logo";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import type { SessionUser } from "@/server/auth/session";
import type { RunSummary } from "@/server/runs/types";

const NAV_ITEMS = [
  { href: "/app", label: "Dashboard", icon: LayoutDashboard },
  { href: "/app/library", label: "Library", icon: FolderOpen },
  { href: "/app/replays", label: "Replays", icon: Play },
  { href: "/app/series", label: "Series explorer", icon: Activity },
  { href: "/app/forecasts", label: "Forecast results", icon: BarChart3 },
  { href: "/app/download", label: "Download", icon: Download },
  { href: "/app/ask", label: "Ask AI", icon: MessageSquare },
  { href: "/app/settings", label: "Settings", icon: Settings },
];

export function AppShell({
  user,
  runs,
  usage,
  children,
}: {
  user: SessionUser;
  runs: RunSummary[];
  usage: { used: number; limit: number; remaining: number };
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileMenu, setMobileMenu] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [paletteQuery, setPaletteQuery] = useState("");
  const [askOpen, setAskOpen] = useState(false);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setPaletteOpen((prev) => !prev);
      }
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "j") {
        event.preventDefault();
        setAskOpen((prev) => !prev);
      }
      if (event.key === "Escape") {
        setPaletteOpen(false);
        setAskOpen(false);
        setMobileMenu(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  async function handleSignOut() {
    await fetch("/api/auth/guest", { method: "DELETE" }).catch(() => undefined);
    await fetch("/api/auth/sign-out", { method: "POST" }).catch(() => undefined);
    router.push("/");
    router.refresh();
  }

  const filteredCommands = [
    ...NAV_ITEMS.map((item) => ({ label: item.label, href: item.href, group: "Pages" })),
    ...runs.map((run) => ({
      label: `Open replay: ${run.title}`,
      href: `/app/replays/${run.id}`,
      group: "Seeded replays",
    })),
  ].filter((item) => item.label.toLowerCase().includes(paletteQuery.toLowerCase()));

  return (
    <div className="flex min-h-screen bg-bg text-text">
      <aside
        className={`hidden shrink-0 flex-col border-r border-divider bg-surface transition-all duration-150 md:flex ${
          collapsed ? "w-16" : "w-60"
        }`}
      >
        <div className="flex h-14 items-center justify-between border-b border-divider px-3">
          <ChronosLogo href="/app" compact={collapsed} />
          <button
            type="button"
            onClick={() => setCollapsed((c) => !c)}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            className="inline-flex h-9 w-9 items-center justify-center rounded-md text-secondary hover:bg-surface-2 hover:text-text"
          >
            {collapsed ? <PanelLeftOpen className="h-4 w-4" /> : <PanelLeftClose className="h-4 w-4" />}
          </button>
        </div>

        <nav aria-label="Workspace navigation" className="flex-1 space-y-1 p-2">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active =
              item.href === "/app" ? pathname === "/app" : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex min-h-11 items-center gap-3 rounded-md px-3 text-sm transition-colors ${
                  active
                    ? "bg-surface-2 font-medium text-accent"
                    : "text-secondary hover:bg-surface-2 hover:text-text"
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                {!collapsed ? <span>{item.label}</span> : null}
              </Link>
            );
          })}
        </nav>

        {!collapsed ? (
          <div className="border-t border-divider p-3 text-xs text-secondary">
            <div className="flex items-center justify-between">
              <span>AI calls today</span>
              <span className="font-mono text-text tabular-nums">
                {usage.used}/{usage.limit}
              </span>
            </div>
            <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-surface-2">
              <div
                className="h-full bg-accent"
                style={{ width: `${Math.min(100, (usage.used / Math.max(1, usage.limit)) * 100)}%` }}
              />
            </div>
            <div className="mt-3 flex items-center justify-between gap-2">
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium text-text">{user.name}</p>
                <p className="truncate" title={user.isGuest ? undefined : user.email}>{user.isGuest ? "Read-only guest" : user.email}</p>
              </div>
              <button
                type="button"
                onClick={handleSignOut}
                aria-label="Sign out"
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-divider hover:bg-surface-2"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </div>
          </div>
        ) : null}
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex h-14 items-center justify-between gap-2 border-b border-divider bg-bg/95 px-4 backdrop-blur-xs">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setMobileMenu(true)}
              aria-label="Open menu"
              className="inline-flex h-11 w-11 items-center justify-center rounded-md border border-divider bg-surface md:hidden"
            >
              <Menu className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setPaletteOpen(true)}
              className="inline-flex h-10 items-center gap-2 rounded-md border border-divider bg-surface px-3 text-sm text-secondary hover:bg-surface-2 hover:text-text"
            >
              <Command className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Jump to replay or page</span>
              <kbd className="rounded bg-surface-2 px-1.5 py-0.5 font-mono text-xs text-text">
                Ctrl+K
              </kbd>
            </button>
          </div>

          <div className="flex items-center gap-2">
            {user.isGuest ? (
              <Link
                href="/sign-up"
                className="hidden min-h-10 items-center rounded-md border border-divider bg-surface px-3 text-xs font-medium text-accent hover:bg-surface-2 sm:inline-flex"
              >
                Guest demo — Sign up to save
              </Link>
            ) : null}
            <button
              type="button"
              aria-label="Open Ask panel"
              onClick={() => setAskOpen((v) => !v)}
              className="inline-flex min-h-11 items-center gap-2 rounded-md border border-divider bg-surface px-3 text-sm font-medium text-text hover:bg-surface-2"
            >
              <MessageSquare className="h-4 w-4 text-accent" />
              <span>Ask</span>
              <kbd className="hidden rounded bg-surface-2 px-1.5 py-0.5 font-mono text-xs text-secondary sm:inline">
                Ctrl+J
              </kbd>
            </button>
            <ThemeToggle />
          </div>
        </header>

        <main key={pathname} className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6">{children}</main>
      </div>

      {mobileMenu ? (
        <div className="fixed inset-0 z-40 flex bg-black/50 md:hidden">
          <div className="flex w-72 flex-col bg-surface p-4">
            <div className="flex items-center justify-between border-b border-divider pb-3">
              <ChronosLogo href="/app" />
              <button
                type="button"
                onClick={() => setMobileMenu(false)}
                aria-label="Close menu"
                className="inline-flex h-10 w-10 items-center justify-center rounded-md hover:bg-surface-2"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <nav className="mt-3 flex-1 space-y-1">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileMenu(false)}
                    className="flex min-h-11 items-center gap-3 rounded-md px-3 text-sm text-text hover:bg-surface-2"
                  >
                    <Icon className="h-4 w-4 text-accent" />
                    <span>{item.label}</span>
                  </Link>
                );
              })}
            </nav>
            <button
              type="button"
              onClick={handleSignOut}
              className="flex min-h-11 items-center gap-2 rounded-md border border-divider px-3 text-sm text-secondary"
            >
              <LogOut className="h-4 w-4" />
              <span>Sign out</span>
            </button>
          </div>
        </div>
      ) : null}

      {askOpen ? (
        <aside
          aria-label="Ask Chronos side panel"
          className="fixed inset-y-0 right-0 z-40 flex w-full max-w-md flex-col border-l border-divider bg-bg p-4 shadow-xl"
        >
          <div className="mb-3 flex items-center justify-between border-b border-divider pb-3">
            <h2 className="text-base font-semibold text-text">Ask Chronos</h2>
            <button
              type="button"
              onClick={() => setAskOpen(false)}
              aria-label="Close Ask panel"
              className="inline-flex h-10 w-10 items-center justify-center rounded-md hover:bg-surface-2"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="min-h-0 flex-1">
            <AskPanel runs={runs} compact />
          </div>
        </aside>
      ) : null}

      {paletteOpen ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Command palette"
          className="fixed inset-0 z-50 flex items-start justify-center bg-black/50 px-4 pt-20"
          onClick={() => setPaletteOpen(false)}
        >
          <div
            className="w-full max-w-lg rounded-lg border border-divider bg-surface p-3 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <input
              type="text"
              autoFocus
              value={paletteQuery}
              onChange={(e) => setPaletteQuery(e.target.value)}
              placeholder="Search pages or seeded replays..."
              aria-label="Command palette search"
              className="w-full rounded-md border border-divider bg-bg px-3 py-2.5 text-sm text-text placeholder:text-secondary"
            />
            <ul className="mt-2 max-h-72 overflow-y-auto divide-y divide-divider">
              {filteredCommands.map((cmd) => (
                <li key={cmd.href}>
                  <button
                    type="button"
                    onClick={() => {
                      setPaletteOpen(false);
                      setPaletteQuery("");
                      router.push(cmd.href);
                    }}
                    className="flex w-full items-center justify-between px-3 py-2.5 text-left text-sm text-text hover:bg-surface-2"
                  >
                    <span>{cmd.label}</span>
                    <span className="text-xs text-secondary">{cmd.group}</span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </div>
      ) : null}
    </div>
  );
}

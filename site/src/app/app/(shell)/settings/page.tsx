import { SettingsPanel } from "@/components/shell/settings-panel";
import { getAiUsageToday } from "@/server/ai/limits";
import { getCurrentUser } from "@/server/auth/session";

export const metadata = {
  title: "Settings",
};

export default async function SettingsPage() {
  const user = await getCurrentUser();
  if (!user) return null;
  const usage = await getAiUsageToday(user.id, user.isGuest);

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-semibold text-text">Settings</h1>
        <p className="mt-1 text-sm text-secondary">
          Manage your profile, color theme, and daily AI allowance.
        </p>
      </header>

      <section className="grid grid-cols-1 gap-4 rounded-md border border-divider bg-surface p-5 sm:grid-cols-2">
        <div>
          <p className="text-xs text-secondary">Account</p>
          <p className="mt-1 text-base font-medium text-text">{user.name}</p>
          <p className="text-sm text-secondary">{user.email}</p>
        </div>
        <div>
          <p className="text-xs text-secondary">Daily AI allowance</p>
          <p className="mt-1 font-mono text-base font-medium text-text tabular-nums">
            {usage.used} used / {usage.limit} limit ({usage.remaining} remaining)
          </p>
          <p className="text-xs text-secondary">Resets at 00:00 UTC ({usage.day})</p>
        </div>
      </section>

      <SettingsPanel role={user.role} isGuest={user.isGuest} />
    </div>
  );
}

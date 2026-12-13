import { redirect } from "next/navigation";
import { AppShell } from "@/components/shell/app-shell";
import { getAiUsageToday } from "@/server/ai/limits";
import { getCurrentUser } from "@/server/auth/session";
import { listRunSummaries } from "@/server/runs/loader";

export const dynamic = "force-dynamic";

export default async function AppShellLayout({ children }: { children: React.ReactNode }) {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/sign-in");
  }
  const [runs, usage] = await Promise.all([
    listRunSummaries(user.id),
    getAiUsageToday(user.id, user.isGuest),
  ]);

  return (
    <AppShell user={user} runs={runs} usage={usage}>
      {children}
    </AppShell>
  );
}

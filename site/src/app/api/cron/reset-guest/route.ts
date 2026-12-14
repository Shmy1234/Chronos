import { NextResponse } from "next/server";
import { ensureGuestWorkspace } from "@/server/runs/seed";
import { getCurrentUser } from "@/server/auth/session";

async function reset() {
  await ensureGuestWorkspace(true);
  return NextResponse.json({ ok: true, resetAt: new Date().toISOString() });
}

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  return reset();
}

export async function POST(request: Request) {
  if (!process.env.BETTER_AUTH_URL || request.headers.get("origin") !== new URL(process.env.BETTER_AUTH_URL).origin) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const user = await getCurrentUser();
  if (!user || user.isGuest || user.role !== "admin") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  return reset();
}

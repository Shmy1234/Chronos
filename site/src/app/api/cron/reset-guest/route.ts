import { NextResponse } from "next/server";
import { ensureGuestWorkspace } from "@/server/runs/seed";

export async function POST() {
  await ensureGuestWorkspace(true);
  return NextResponse.json({ ok: true, resetAt: new Date().toISOString() });
}

export async function GET() {
  await ensureGuestWorkspace(true);
  return NextResponse.json({ ok: true, resetAt: new Date().toISOString() });
}

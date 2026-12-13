import { NextResponse } from "next/server";
import { getCurrentUser } from "@/server/auth/session";
import { listRunSummaries } from "@/server/runs/loader";

export async function GET() {
  const user = await getCurrentUser();
  const runs = await listRunSummaries(user?.id ?? null);
  return NextResponse.json({ runs });
}

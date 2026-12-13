import { NextResponse } from "next/server";
import { getCurrentUser } from "@/server/auth/session";
import { getRunPayload } from "@/server/runs/loader";

export async function GET(
  _request: Request,
  context: { params: Promise<{ runId: string }> }
) {
  const { runId } = await context.params;
  const user = await getCurrentUser();
  const run = await getRunPayload(runId, user?.id ?? null);
  if (!run) {
    return NextResponse.json({ error: "Replay not found" }, { status: 404 });
  }
  return NextResponse.json({ run });
}

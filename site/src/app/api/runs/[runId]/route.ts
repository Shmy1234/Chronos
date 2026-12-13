import { NextResponse } from "next/server";
import { getRunPayload } from "@/server/runs/loader";

export async function GET(
  _request: Request,
  context: { params: Promise<{ runId: string }> }
) {
  const { runId } = await context.params;
  const run = await getRunPayload(runId);
  if (!run) {
    return NextResponse.json({ error: "Replay not found" }, { status: 404 });
  }
  return NextResponse.json({ run });
}

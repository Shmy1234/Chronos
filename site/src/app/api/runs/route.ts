import { NextResponse } from "next/server";
import { listRunSummaries } from "@/server/runs/loader";

export async function GET() {
  const runs = await listRunSummaries();
  return NextResponse.json({ runs });
}

import { NextResponse } from "next/server";
import { z } from "zod";
import { askChronosCopilot } from "@/server/ai/copilot";
import {
  checkRateLimit,
  consumeAiQuota,
  getAiUsageToday,
  verifyTurnstile,
} from "@/server/ai/limits";
import { getCurrentUser } from "@/server/auth/session";
import { getRunPayload } from "@/server/runs/loader";

const askSchema = z.object({
  runId: z.string().min(1),
  question: z.string().min(2).max(500),
  turnstileToken: z.string().optional(),
});

function clientIp(request: Request): string {
  return (
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    request.headers.get("x-real-ip") ||
    "127.0.0.1"
  );
}

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Sign in required" }, { status: 401 });
  }
  const usage = await getAiUsageToday(user.id, user.isGuest);
  return NextResponse.json({
    usage,
    configured: Boolean(process.env.OPENAI_API_KEY),
    model: process.env.OPENAI_API_KEY ? process.env.OPENAI_MODEL || "gpt-4o-mini" : "local-frame-stub",
  });
}

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Sign in required" }, { status: 401 });
  }

  const ip = clientIp(request);
  const rate = await checkRateLimit(`ai:${ip}`, 25);
  if (!rate.allowed) {
    return NextResponse.json(
      { error: "Rate limit reached for this IP. Wait a minute and try again." },
      { status: 429 }
    );
  }

  const parsed = askSchema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json({ error: "Provide a replay and a question." }, { status: 400 });
  }

  if (user.isGuest && process.env.TURNSTILE_SECRET_KEY) {
    const ok = await verifyTurnstile(parsed.data.turnstileToken, ip);
    if (!ok) {
      return NextResponse.json(
        { error: "Guest verification failed. Complete the check and try again." },
        { status: 400 }
      );
    }
  }

  const quota = await consumeAiQuota(user.id, user.isGuest);
  if (!quota.allowed) {
    return NextResponse.json(
      {
        error: user.isGuest
          ? "The shared guest workspace has reached its daily AI cap (50 requests). Create a free account for your own 20/day allowance, or continue inspecting replays directly."
          : "You have reached your daily AI allowance (20 requests). Replays, series and forecast comparisons remain available.",
        usage: quota,
      },
      { status: 429 }
    );
  }

  const run = await getRunPayload(parsed.data.runId, user.id);
  if (!run) {
    return NextResponse.json({ error: "Selected replay was not found." }, { status: 404 });
  }

  const result = await askChronosCopilot(parsed.data.question, run);
  return NextResponse.json({
    ...result,
    usage: quota,
  });
}

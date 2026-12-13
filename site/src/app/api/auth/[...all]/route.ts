import { toNextJsHandler } from "better-auth/next-js";
import { NextResponse } from "next/server";
import { checkRateLimit, verifyTurnstile } from "@/server/ai/limits";
import { auth } from "@/server/auth";
import { ensureDbReady } from "@/server/db";

const handler = toNextJsHandler(auth);

function clientIp(request: Request): string {
  return (
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    request.headers.get("x-real-ip") ||
    "127.0.0.1"
  );
}

export async function GET(request: Request) {
  await ensureDbReady();
  return handler.GET(request);
}

export async function POST(request: Request) {
  await ensureDbReady();
  const url = new URL(request.url);
  const ip = clientIp(request);

  if (url.pathname.includes("/sign-in") || url.pathname.includes("/sign-up")) {
    const rate = await checkRateLimit(`auth:${ip}`, 30);
    if (!rate.allowed) {
      return NextResponse.json(
        { error: "Too many authentication attempts. Wait a minute and try again." },
        { status: 429 }
      );
    }
  }

  if (url.pathname.includes("/sign-up") && process.env.TURNSTILE_SECRET_KEY) {
    const token = request.headers.get("x-turnstile-token") || undefined;
    const valid = await verifyTurnstile(token, ip);
    if (!valid) {
      return NextResponse.json(
        { error: "Verification check failed. Refresh and try again." },
        { status: 400 }
      );
    }
  }

  return handler.POST(request);
}

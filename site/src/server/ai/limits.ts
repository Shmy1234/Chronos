import crypto from "node:crypto";
import { and, eq } from "drizzle-orm";
import { db, ensureDbReady, schema } from "@/server/db";

export function todayKey(now: Date = new Date()): string {
  return now.toISOString().slice(0, 10);
}

export function minuteWindowKey(now: Date = new Date()): string {
  return now.toISOString().slice(0, 16);
}

export function dailyLimitFor(isGuest: boolean): number {
  if (isGuest) {
    const parsed = Number.parseInt(process.env.GUEST_DAILY_AI_LIMIT || "50", 10);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : 50;
  }
  return 20;
}

export async function getAiUsageToday(userId: string, isGuest: boolean) {
  await ensureDbReady();
  const day = todayKey();
  const limit = dailyLimitFor(isGuest);
  const [row] = await db
    .select()
    .from(schema.aiUsage)
    .where(and(eq(schema.aiUsage.userId, userId), eq(schema.aiUsage.day, day)))
    .limit(1);
  const used = row?.count ?? 0;
  return { used, limit, remaining: Math.max(0, limit - used), day };
}

export async function consumeAiQuota(userId: string, isGuest: boolean) {
  await ensureDbReady();
  const day = todayKey();
  const limit = dailyLimitFor(isGuest);
  const [row] = await db
    .select()
    .from(schema.aiUsage)
    .where(and(eq(schema.aiUsage.userId, userId), eq(schema.aiUsage.day, day)))
    .limit(1);
  const current = row?.count ?? 0;
  if (current >= limit) {
    return { allowed: false, used: current, limit, remaining: 0, day };
  }
  const nextCount = current + 1;
  if (row) {
    await db
      .update(schema.aiUsage)
      .set({ count: nextCount, updatedAt: new Date() })
      .where(eq(schema.aiUsage.id, row.id));
  } else {
    await db.insert(schema.aiUsage).values({
      id: `ai-${crypto.randomUUID().slice(0, 12)}`,
      userId,
      day,
      count: 1,
    });
  }
  return { allowed: true, used: nextCount, limit, remaining: Math.max(0, limit - nextCount), day };
}

export async function checkRateLimit(
  bucket: string,
  maxPerMinute: number
): Promise<{ allowed: boolean; count: number }> {
  await ensureDbReady();
  const windowKey = minuteWindowKey();
  const [row] = await db
    .select()
    .from(schema.rateLimits)
    .where(and(eq(schema.rateLimits.bucket, bucket), eq(schema.rateLimits.windowKey, windowKey)))
    .limit(1);
  const current = row?.count ?? 0;
  if (current >= maxPerMinute) {
    return { allowed: false, count: current };
  }
  if (row) {
    await db
      .update(schema.rateLimits)
      .set({ count: current + 1, updatedAt: new Date() })
      .where(eq(schema.rateLimits.id, row.id));
  } else {
    await db.insert(schema.rateLimits).values({
      id: `rl-${crypto.randomUUID().slice(0, 12)}`,
      bucket,
      windowKey,
      count: 1,
    });
  }
  return { allowed: true, count: current + 1 };
}

export async function verifyTurnstile(token: string | undefined, ip: string): Promise<boolean> {
  const secret = process.env.TURNSTILE_SECRET_KEY;
  if (!secret) {
    return true;
  }
  if (!token) {
    return false;
  }
  const body = new URLSearchParams({
    secret,
    response: token,
    remoteip: ip,
  });
  const response = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
    method: "POST",
    body,
  });
  if (!response.ok) {
    return false;
  }
  const data = (await response.json()) as { success?: boolean };
  return Boolean(data.success);
}

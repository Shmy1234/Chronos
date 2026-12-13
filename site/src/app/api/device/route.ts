import crypto from "node:crypto";
import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/server/auth/session";
import { db, ensureDbReady, schema } from "@/server/db";

const verifySchema = z.object({
  userCode: z.string().min(6).max(12),
});

function formatUserCode(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let out = "";
  for (let i = 0; i < 6; i += 1) {
    out += chars[crypto.randomInt(0, chars.length)];
  }
  return `${out.slice(0, 3)}-${out.slice(3)}`;
}

export async function POST() {
  await ensureDbReady();
  const code = crypto.randomBytes(16).toString("hex");
  const userCode = formatUserCode();
  const expiresAt = new Date(Date.now() + 10 * 60 * 1000);
  await db.insert(schema.deviceCodes).values({
    code,
    userCode,
    status: "pending",
    expiresAt,
  });
  return NextResponse.json({
    deviceCode: code,
    userCode,
    expiresAt: expiresAt.toISOString(),
    verificationPath: "/app/download",
  });
}

export async function PATCH(request: Request) {
  await ensureDbReady();
  const user = await getCurrentUser();
  if (!user || user.isGuest) {
    return NextResponse.json(
      { error: "Sign in with a personal account to pair the desktop app." },
      { status: 401 }
    );
  }

  const parsed = verifySchema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json({ error: "Enter a valid 6-character code." }, { status: 400 });
  }

  const normalized = parsed.data.userCode.trim().toUpperCase();
  const [entry] = await db
    .select()
    .from(schema.deviceCodes)
    .where(eq(schema.deviceCodes.userCode, normalized))
    .limit(1);

  if (!entry || entry.expiresAt < new Date()) {
    return NextResponse.json({ error: "Code not found or expired." }, { status: 404 });
  }

  const token = `chr_${crypto.randomBytes(24).toString("hex")}`;
  await db
    .update(schema.deviceCodes)
    .set({ userId: user.id, token, status: "approved" })
    .where(eq(schema.deviceCodes.code, entry.code));

  return NextResponse.json({ ok: true, status: "approved", userCode: normalized });
}

export async function GET(request: Request) {
  await ensureDbReady();
  const code = new URL(request.url).searchParams.get("code");
  if (!code) {
    return NextResponse.json({ error: "Missing device code" }, { status: 400 });
  }

  const [entry] = await db
    .select()
    .from(schema.deviceCodes)
    .where(eq(schema.deviceCodes.code, code))
    .limit(1);

  if (!entry || entry.expiresAt < new Date()) {
    return NextResponse.json({ status: "expired" }, { status: 410 });
  }

  if (entry.status !== "approved" || !entry.token) {
    return NextResponse.json({ status: "pending" });
  }

  return NextResponse.json({ status: "approved", token: entry.token });
}

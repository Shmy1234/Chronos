import crypto from "node:crypto";
import { and, eq, gt } from "drizzle-orm";
import { db, ensureDbReady, schema } from "@/server/db";

export async function approvePendingDeviceCode(
  userCode: string,
  userId: string
): Promise<{ approved: boolean; token?: string }> {
  await ensureDbReady();
  const normalized = userCode.trim().toUpperCase();
  const token = `chr_${crypto.randomBytes(24).toString("hex")}`;
  const updated = await db
    .update(schema.deviceCodes)
    .set({ userId, token, status: "approved" })
    .where(
      and(
        eq(schema.deviceCodes.userCode, normalized),
        eq(schema.deviceCodes.status, "pending"),
        gt(schema.deviceCodes.expiresAt, new Date())
      )
    )
    .returning();

  if (updated.length === 0) {
    return { approved: false };
  }
  return { approved: true, token: updated[0].token ?? undefined };
}

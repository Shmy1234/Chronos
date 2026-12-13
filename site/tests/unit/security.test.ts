import crypto from "node:crypto";
import { eq } from "drizzle-orm";
import { beforeAll, describe, expect, it } from "vitest";
import { checkRateLimit, consumeAiQuota } from "@/server/ai/limits";
import { approvePendingDeviceCode } from "@/server/auth/device";
import { db, runMigrations, schema } from "@/server/db";
import { getRunPayload, listRunSummaries, loadSeededPayloadsFromDisk } from "@/server/runs/loader";

describe("security and concurrency invariants", () => {
  const aliceId = `user-alice-${crypto.randomUUID().slice(0, 8)}`;
  const bobId = `user-bob-${crypto.randomUUID().slice(0, 8)}`;

  beforeAll(async () => {
    process.env.DATABASE_URL = "pglite:memory";
    await runMigrations();
    await db
      .insert(schema.user)
      .values([
        { id: aliceId, name: "Alice", email: `${aliceId}@example.com`, emailVerified: true },
        { id: bobId, name: "Bob", email: `${bobId}@example.com`, emailVerified: true },
      ])
      .onConflictDoNothing();
  });

  it("isolates private desktop runs from public and cross-user readers", async () => {
    const sample = loadSeededPayloadsFromDisk()[0];
    const privateId = `desktop-priv-${crypto.randomUUID().slice(0, 8)}`;
    await db.insert(schema.runs).values({
      id: privateId,
      title: "Alice private CSV",
      summary: "Private desktop run",
      seed: null,
      eventCount: sample.event_count,
      engine: sample.engine,
      classification: "simulated",
      source: "desktop",
      ownerId: aliceId,
      firstDiffEvent: null,
      firstDiffTsNs: null,
      optPnl: sample.models[0].pnl,
      realPnl: sample.models[1].pnl,
      pessPnl: sample.models[2].pnl,
      optPessSpread: sample.opt_pess_spread,
      bookHash: sample.models[0].book_hash,
      trades: sample.models[0].trades,
      rejected: sample.models[0].rejected,
      payload: { ...sample, id: privateId },
    });

    const publicList = await listRunSummaries(null);
    const bobList = await listRunSummaries(bobId);
    const aliceList = await listRunSummaries(aliceId);

    expect(publicList.some((r) => r.id === privateId)).toBe(false);
    expect(bobList.some((r) => r.id === privateId)).toBe(false);
    expect(aliceList.some((r) => r.id === privateId)).toBe(true);

    expect(await getRunPayload(privateId, null)).toBeNull();
    expect(await getRunPayload(privateId, bobId)).toBeNull();
    expect((await getRunPayload(privateId, aliceId))?.id).toBe(privateId);
  });

  it("enforces AI quota and rate limits atomically under concurrency", async () => {
    const bucket = `rl-test-${crypto.randomUUID().slice(0, 8)}`;
    const rateResults = await Promise.all(
      Array.from({ length: 12 }, () => checkRateLimit(bucket, 5))
    );
    expect(rateResults.filter((r) => r.allowed).length).toBe(5);

    const quotaUser = `quota-${crypto.randomUUID().slice(0, 8)}`;
    await db.insert(schema.user).values({
      id: quotaUser,
      name: "Quota",
      email: `${quotaUser}@example.com`,
      emailVerified: true,
    });
    const quotaResults = await Promise.all(
      Array.from({ length: 25 }, () => consumeAiQuota(quotaUser, false))
    );
    expect(quotaResults.filter((r) => r.allowed).length).toBe(20);
  });

  it("prevents reassigning an already approved device code", async () => {
    const code = crypto.randomBytes(8).toString("hex");
    const userCode = `T${crypto.randomInt(10, 99)}-${crypto.randomInt(100, 999)}`;
    await db.insert(schema.deviceCodes).values({
      code,
      userCode,
      status: "pending",
      expiresAt: new Date(Date.now() + 60_000),
    });

    const [r1, r2] = await Promise.all([
      approvePendingDeviceCode(userCode, aliceId),
      approvePendingDeviceCode(userCode, bobId),
    ]);

    expect([r1.approved, r2.approved].filter(Boolean).length).toBe(1);
    const [stored] = await db
      .select()
      .from(schema.deviceCodes)
      .where(eq(schema.deviceCodes.code, code))
      .limit(1);
    expect(stored.status).toBe("approved");
    expect([aliceId, bobId]).toContain(stored.userId);

    const repeat = await approvePendingDeviceCode(userCode, bobId);
    expect(repeat.approved).toBe(false);
  });
});

import crypto from "node:crypto";
import { and, eq, gt } from "drizzle-orm";
import { cookies, headers } from "next/headers";
import { db, ensureDbReady, schema } from "@/server/db";
import { ensureGuestWorkspace, ensureUserWorkspace, GUEST_USER_ID } from "@/server/runs/seed";
import { auth } from "./index";

export const GUEST_COOKIE = "chronos_guest_session";

export interface SessionUser {
  id: string;
  name: string;
  email: string;
  role: string;
  isGuest: boolean;
  workspaceId: string;
  readOnly: boolean;
}

export async function getCurrentUser(): Promise<SessionUser | null> {
  await ensureDbReady();
  const reqHeaders = await headers();
  try {
    const result = await auth.api.getSession({ headers: reqHeaders });
    if (result?.user) {
      const [dbUser] = await db
        .select()
        .from(schema.user)
        .where(eq(schema.user.id, result.user.id))
        .limit(1);
      if (dbUser) {
        const workspaceId = await ensureUserWorkspace(dbUser.id, dbUser.name);
        return {
          id: dbUser.id,
          name: dbUser.name,
          email: dbUser.email,
          role: dbUser.role,
          isGuest: dbUser.isGuest,
          workspaceId,
          readOnly: dbUser.isGuest,
        };
      }
    }
  } catch {
  }

  const cookieStore = await cookies();
  const guestToken = cookieStore.get(GUEST_COOKIE)?.value;
  if (!guestToken) {
    return null;
  }

  const now = new Date();
  const [guestSession] = await db
    .select()
    .from(schema.session)
    .where(and(eq(schema.session.token, guestToken), gt(schema.session.expiresAt, now)))
    .limit(1);

  if (!guestSession || guestSession.userId !== GUEST_USER_ID) {
    return null;
  }

  await ensureGuestWorkspace(false);
  const [guest] = await db
    .select()
    .from(schema.user)
    .where(eq(schema.user.id, GUEST_USER_ID))
    .limit(1);

  if (!guest) {
    return null;
  }

  const workspaceId = await ensureUserWorkspace(guest.id, guest.name);
  return {
    id: guest.id,
    name: guest.name,
    email: guest.email,
    role: guest.role,
    isGuest: true,
    workspaceId,
    readOnly: true,
  };
}

export async function createGuestSession(): Promise<{ token: string; expiresAt: Date }> {
  await ensureGuestWorkspace(false);
  const token = crypto.randomBytes(24).toString("hex");
  const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);
  await db.insert(schema.session).values({
    id: `sess-${crypto.randomUUID().slice(0, 12)}`,
    token,
    userId: GUEST_USER_ID,
    expiresAt,
  });
  return { token, expiresAt };
}

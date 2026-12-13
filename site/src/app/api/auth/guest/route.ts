import { NextResponse } from "next/server";
import { createGuestSession, GUEST_COOKIE } from "@/server/auth/session";

export async function POST() {
  const { token, expiresAt } = await createGuestSession();
  const response = NextResponse.json({ ok: true, mode: "guest" });
  response.cookies.set(GUEST_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    expires: expiresAt,
    secure: process.env.NODE_ENV === "production",
  });
  return response;
}

export async function DELETE() {
  const response = NextResponse.json({ ok: true });
  response.cookies.delete(GUEST_COOKIE);
  return response;
}

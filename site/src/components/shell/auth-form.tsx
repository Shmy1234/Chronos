"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { GuestDemoButton } from "@/components/ui/guest-demo-button";
import { MotionButton } from "@/components/ui/motion-button";

export function AuthForm({
  mode,
  oauth,
}: {
  mode: "sign-in" | "sign-up";
  oauth: { github: boolean; google: boolean; turnstileSiteKey: string };
}) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const endpoint =
        mode === "sign-up" ? "/api/auth/sign-up/email" : "/api/auth/sign-in/email";
      const payload =
        mode === "sign-up"
          ? { name: name.trim() || "Chronos user", email: email.trim(), password }
          : { email: email.trim(), password };
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.message || data.error || "Authentication failed. Check your credentials.");
        setLoading(false);
        return;
      }
      router.push("/app");
      router.refresh();
    } catch {
      setError("Network error while signing in.");
      setLoading(false);
    }
  }

  return (
    <div className="mx-auto w-full max-w-md space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-text">
          {mode === "sign-up" ? "Create a Chronos account" : "Sign in to Chronos"}
        </h1>
        <p className="mt-1 text-sm text-secondary">
          {mode === "sign-up"
            ? "New accounts start with 3 sample replays in a Getting started folder."
            : "Access your saved replay folders, series comparisons, and desktop sync."}
        </p>
      </div>

      <div className="rounded-md border border-divider bg-surface p-4">
        <p className="mb-2 text-xs text-secondary">Explore immediately without registering</p>
        <GuestDemoButton label="Try the demo" variant="secondary" className="w-full" />
      </div>

      {oauth.github || oauth.google ? (
        <div className="space-y-2">
          {oauth.github ? (
            <button
              type="button"
              onClick={() => router.push("/api/auth/sign-in/social?provider=github")}
              className="flex min-h-11 w-full items-center justify-center rounded-md border border-divider bg-surface text-sm font-medium text-text hover:bg-surface-2"
            >
              Continue with GitHub
            </button>
          ) : null}
          {oauth.google ? (
            <button
              type="button"
              onClick={() => router.push("/api/auth/sign-in/social?provider=google")}
              className="flex min-h-11 w-full items-center justify-center rounded-md border border-divider bg-surface text-sm font-medium text-text hover:bg-surface-2"
            >
              Continue with Google
            </button>
          ) : null}
        </div>
      ) : null}

      <form onSubmit={handleSubmit} className="space-y-4">
        {mode === "sign-up" ? (
          <div>
            <label htmlFor="auth-name" className="block text-sm font-medium text-text">
              Name
            </label>
            <input
              id="auth-name"
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="mt-1 min-h-11 w-full rounded-md border border-divider bg-surface px-3 text-sm text-text"
            />
          </div>
        ) : null}

        <div>
          <label htmlFor="auth-email" className="block text-sm font-medium text-text">
            Email
          </label>
          <input
            id="auth-email"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="mt-1 min-h-11 w-full rounded-md border border-divider bg-surface px-3 text-sm text-text"
          />
        </div>

        <div>
          <label htmlFor="auth-password" className="block text-sm font-medium text-text">
            Password
          </label>
          <input
            id="auth-password"
            type="password"
            required
            minLength={8}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="mt-1 min-h-11 w-full rounded-md border border-divider bg-surface px-3 text-sm text-text"
          />
        </div>

        {error ? (
          <p role="alert" className="text-sm text-ask">
            {error}
          </p>
        ) : null}

        <MotionButton type="submit" disabled={loading} className="w-full">
          {loading
            ? "Please wait..."
            : mode === "sign-up"
              ? "Create account"
              : "Sign in"}
        </MotionButton>
      </form>

      <p className="text-sm text-secondary">
        {mode === "sign-up" ? (
          <>
            Already have an account?{" "}
            <Link href="/sign-in" className="font-medium text-accent underline">
              Sign in
            </Link>
          </>
        ) : (
          <>
            Need an account?{" "}
            <Link href="/sign-up" className="font-medium text-accent underline">
              Create one
            </Link>
          </>
        )}
      </p>
    </div>
  );
}

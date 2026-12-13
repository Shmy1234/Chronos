"use client";

import { CheckCircle2 } from "lucide-react";
import { useState } from "react";
import { MotionButton } from "@/components/ui/motion-button";

export function DevicePairForm({ isGuest }: { isGuest: boolean }) {
  const [userCode, setUserCode] = useState("");
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handlePair(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setStatus("");
    setLoading(true);
    try {
      const res = await fetch("/api/device", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userCode }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not verify code.");
        setLoading(false);
        return;
      }
      setStatus(`Paired desktop session ${data.userCode}. You can now click Push to Library in Chronos Desktop.`);
      setUserCode("");
    } catch {
      setError("Network error while verifying device code.");
    } finally {
      setLoading(false);
    }
  }

  if (isGuest) {
    return (
      <p className="text-sm text-secondary">
        Guest sessions cannot pair desktop apps or push runs. Sign up for a free account to enable Push to Library.
      </p>
    );
  }

  return (
    <form onSubmit={handlePair} className="space-y-3">
      <div className="flex flex-wrap gap-2">
        <input
          type="text"
          value={userCode}
          onChange={(e) => setUserCode(e.target.value.toUpperCase())}
          placeholder="ABC-123"
          aria-label="Desktop device code"
          className="min-h-11 w-48 rounded-md border border-divider bg-bg px-3 font-mono text-sm uppercase text-text"
        />
        <MotionButton type="submit" disabled={loading || userCode.trim().length < 6}>
          {loading ? "Pairing..." : "Approve device"}
        </MotionButton>
      </div>
      {status ? (
        <p className="flex items-center gap-2 text-sm text-bid">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{status}</span>
        </p>
      ) : null}
      {error ? (
        <p role="alert" className="text-sm text-ask">
          {error}
        </p>
      ) : null}
    </form>
  );
}

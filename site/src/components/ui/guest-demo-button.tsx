"use client";

import { ArrowRight } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { MotionButton } from "./motion-button";

export function GuestDemoButton({
  redirectTo = "/app",
  label = "Try the demo",
  variant = "primary",
  className = "",
}: {
  redirectTo?: string;
  label?: string;
  variant?: "primary" | "secondary";
  className?: string;
}) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleClick() {
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/auth/guest", { method: "POST" });
      if (!res.ok) {
        setError("Could not start demo session. Try again.");
        setLoading(false);
        return;
      }
      router.push(redirectTo);
      router.refresh();
    } catch {
      setError("Network error while opening demo.");
      setLoading(false);
    }
  }

  return (
    <div className="inline-flex flex-col items-start gap-1">
      <MotionButton
        type="button"
        variant={variant}
        onClick={handleClick}
        disabled={loading}
        icon={<ArrowRight className="h-4 w-4" />}
        className={className}
      >
        {loading ? "Opening demo..." : label}
      </MotionButton>
      {error ? <p className="text-xs text-ask">{error}</p> : null}
    </div>
  );
}

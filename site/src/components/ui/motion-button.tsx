"use client";

import { motion, useReducedMotion } from "motion/react";
import type { ButtonHTMLAttributes, ReactNode } from "react";

interface MotionButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "secondary" | "ghost";
  icon?: ReactNode;
  children: ReactNode;
}

export function MotionButton({
  variant = "primary",
  icon,
  className = "",
  children,
  disabled,
  ...rest
}: MotionButtonProps) {
  const reduced = useReducedMotion();

  const styles =
    variant === "primary"
      ? "bg-accent text-accent-ink hover:bg-accent-hover border border-transparent"
      : variant === "secondary"
        ? "bg-surface text-text hover:bg-surface-2 border border-divider"
        : "bg-transparent text-text hover:bg-surface-2 border border-transparent";

  return (
    <motion.button
      whileHover={reduced || disabled ? undefined : { y: -1 }}
      whileTap={reduced || disabled ? undefined : { scale: 0.97 }}
      transition={
        reduced
          ? { duration: 0.12 }
          : { type: "spring", stiffness: 520, damping: 28, mass: 0.6 }
      }
      disabled={disabled}
      className={`group inline-flex min-h-11 items-center justify-center gap-2 rounded-md px-4 py-2 text-sm font-medium transition-colors duration-150 disabled:cursor-not-allowed disabled:opacity-50 ${styles} ${className}`}
      {...(rest as Record<string, unknown>)}
    >
      <span>{children}</span>
      {icon ? (
        <span className="inline-flex transition-transform duration-150 group-hover:translate-x-0.5">
          {icon}
        </span>
      ) : null}
    </motion.button>
  );
}

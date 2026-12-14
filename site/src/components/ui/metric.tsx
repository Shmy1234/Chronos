"use client";

import { animate, useInView, useReducedMotion } from "motion/react";
import { useEffect, useRef } from "react";

export function Metric({ value }: { value: number }) {
  const label = value.toLocaleString("en-US");
  const ref = useRef<HTMLSpanElement>(null);
  const visible = useInView(ref, { once: true });
  const reduced = useReducedMotion();

  useEffect(() => {
    const element = ref.current;
    if (!element || !visible || reduced) return;
    const formatter = new Intl.NumberFormat("en-US", { maximumFractionDigits: 3 });
    const controls = animate(0, value, {
      duration: 0.8,
      ease: "easeOut",
      onUpdate: next => { element.textContent = formatter.format(Math.round(next)); },
      onComplete: () => { element.textContent = label; },
    });
    return () => {
      controls.stop();
      element.textContent = label;
    };
  }, [label, reduced, value, visible]);

  return (
    <>
      <span className="sr-only">{label}</span>
      <span aria-hidden="true" ref={ref}>{label}</span>
    </>
  );
}

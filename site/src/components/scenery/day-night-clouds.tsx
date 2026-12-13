"use client";

import { useEffect, useRef, useState } from "react";

interface DayNightCloudsProps {
  still?: boolean;
  className?: string;
}

function lerp(a: number, b: number, t: number): number {
  return Math.round(a + (b - a) * t);
}

function mixRgb(c1: [number, number, number], c2: [number, number, number], t: number): string {
  return `rgb(${lerp(c1[0], c2[0], t)}, ${lerp(c1[1], c2[1], t)}, ${lerp(c1[2], c2[2], t)})`;
}

export function DayNightClouds({ still = false, className = "" }: DayNightCloudsProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [progress, setProgress] = useState(still ? 0.35 : 0);
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    if (still) {
      return;
    }
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced) {
      return;
    }

    const el = containerRef.current;
    let isVisible = true;
    const observer =
      el && typeof IntersectionObserver !== "undefined"
        ? new IntersectionObserver(
            (entries) => {
              isVisible = Boolean(entries[0]?.isIntersecting);
              setVisible(isVisible);
            },
            { threshold: 0 }
          )
        : null;
    if (el && observer) {
      observer.observe(el);
    }

    let rafId = 0;
    const onScroll = () => {
      if (!isVisible || rafId) {
        return;
      }
      rafId = window.requestAnimationFrame(() => {
        rafId = 0;
        const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
        const ratio = Math.min(1, Math.max(0, window.scrollY / maxScroll));
        setProgress(ratio);
      });
    };

    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();
    return () => {
      window.removeEventListener("scroll", onScroll);
      if (rafId) window.cancelAnimationFrame(rafId);
      observer?.disconnect();
    };
  }, [still]);

  const duskPhase = progress < 0.5 ? progress * 2 : (progress - 0.5) * 2;
  const topColor =
    progress < 0.5
      ? mixRgb([198, 219, 229], [66, 86, 102], duskPhase)
      : mixRgb([66, 86, 102], [16, 21, 26], duskPhase);
  const bottomColor =
    progress < 0.5
      ? mixRgb([238, 244, 246], [198, 152, 118], duskPhase)
      : mixRgb([198, 152, 118], [29, 37, 42], duskPhase);
  const cloudBack =
    progress < 0.5
      ? mixRgb([255, 255, 255], [168, 152, 142], duskPhase)
      : mixRgb([168, 152, 142], [44, 58, 67], duskPhase);
  const cloudFront =
    progress < 0.5
      ? mixRgb([244, 248, 250], [116, 126, 134], duskPhase)
      : mixRgb([116, 126, 134], [29, 39, 46], duskPhase);
  const sunOpacity = Math.max(0, 1 - progress * 2.1);
  const starOpacity = Math.max(0, (progress - 0.52) * 2);

  const shiftBack = still || !visible ? 0 : progress * -42;
  const shiftMid = still || !visible ? 0 : progress * 34;
  const shiftFront = still || !visible ? 0 : progress * -58;

  return (
    <div
      ref={containerRef}
      aria-hidden="true"
      className={`pointer-events-none select-none overflow-hidden ${className}`}
      style={{
        background: `linear-gradient(180deg, ${topColor} 0%, ${bottomColor} 100%)`,
      }}
    >
      <svg
        viewBox="0 0 1440 420"
        preserveAspectRatio="xMidYMax slice"
        className="h-full w-full"
      >
        <g style={{ opacity: sunOpacity }}>
          <circle cx="1120" cy={96 + progress * 120} r="36" fill="#F2D7A8" fillOpacity="0.65" />
        </g>

        <g style={{ opacity: starOpacity }} fill="#E4E9E9">
          <circle cx="190" cy="64" r="1.5" />
          <circle cx="340" cy="92" r="1.2" />
          <circle cx="520" cy="48" r="1.6" />
          <circle cx="760" cy="80" r="1.3" />
          <circle cx="980" cy="54" r="1.7" />
          <circle cx="1210" cy="76" r="1.4" />
          <circle cx="1330" cy="46" r="1.2" />
        </g>

        <g style={{ transform: `translate3d(${shiftBack}px, 0, 0)` }}>
          <path
            d="M-80 265 C 40 215, 160 220, 260 245 C 340 190, 490 190, 580 238 C 680 198, 820 205, 920 244 C 1030 190, 1210 195, 1340 242 C 1420 222, 1490 230, 1540 258 L 1540 420 L -80 420 Z"
            fill={cloudBack}
            fillOpacity="0.58"
          />
        </g>

        <g style={{ transform: `translate3d(${shiftMid}px, 0, 0)` }}>
          <path
            d="M-100 310 C 30 260, 190 262, 310 296 C 430 242, 600 246, 720 292 C 850 248, 1020 250, 1150 296 C 1270 258, 1400 266, 1540 302 L 1540 420 L -100 420 Z"
            fill={cloudBack}
            fillOpacity="0.78"
          />
        </g>

        <g style={{ transform: `translate3d(${shiftFront}px, 0, 0)` }}>
          <path
            d="M-120 356 C 40 308, 220 314, 370 344 C 520 298, 700 304, 850 342 C 1010 302, 1210 308, 1370 346 C 1450 332, 1510 338, 1560 352 L 1560 420 L -120 420 Z"
            fill={cloudFront}
            fillOpacity="0.92"
          />
        </g>

        <line
          x1="0"
          y1="418"
          x2="1440"
          y2="418"
          stroke="#64B69F"
          strokeOpacity="0.45"
          strokeWidth="2"
        />
      </svg>
    </div>
  );
}

/**
 * waitCheck: a wait and its end as one line. It runs round a circle while a request is out
 * ("spin"), then leaves the circle and lies down as a check ("done"); at "rest" it is out of
 * sight, in its place, ready to run. The path is two laps of the circle, a way in, and the check;
 * each block's styles move a single dash along it (`__spinner`, by `data-state`, with the dash on
 * the check under `data-landed`) and pass their own prefix.
 * Docs: https://airflib.com/docs/lib#wait-check
 */
"use client";

import { useLayoutEffect, useRef } from "react";

// ── Constants ─────────────────────────────

/**
 * The line takes this long to leave the circle and lie down as a check, and 5 ms more for each
 * unit of its path still ahead of it (a lap is 56.55), so it never has to hurry.
 */
const LAND_MS = 600;
const LAND_MS_PER_UNIT = 5;
/** Between steps the check is drawn briskly: it is done before its screen has left. */
const LAND_BRISK_MS = 260;
/** Starts at the pace the line was running at, then slows into the check. */
const LAND_EASING = "cubic-bezier(0.4, 0.4, 0.2, 1)";

// ── Types ─────────────────────────────────

export interface WaitCheckProps {
  /** The block's class prefix: the line is `<prefix>__spinner`. */
  prefix: string;
  state: "spin" | "done" | "rest";
  /** Between steps: drawn briskly, and gone with its screen. @default false */
  brisk?: boolean;
  /** Told how long a check that stays takes to draw, as it starts. @default undefined */
  onLanding?: (drawnInMs: number) => void;
}

// ── Component ─────────────────────────────

export function WaitCheck({ prefix, state, brisk = false, onLanding }: WaitCheckProps) {
  const line = useRef<SVGSVGElement>(null);
  const landing = useRef<Animation | null>(null);
  // The end starts where the dash is on its lap right now, which only the browser knows: read it,
  // let the styles put the dash on the check (`data-landed`), and move it there from where it was.
  useLayoutEffect(() => {
    const svg = line.current;
    if (svg === null) return;
    // Only another state takes the check back: on a screen that is leaving, it stays as drawn.
    if (state !== "done") {
      landing.current?.cancel();
      landing.current = null;
      svg.removeAttribute("data-landed");
      return;
    }
    const from = getComputedStyle(svg);
    const start = {
      offset: from.strokeDashoffset,
      dash: from.strokeDasharray,
      strength: from.strokeOpacity,
    };
    svg.setAttribute("data-landed", "");
    const to = getComputedStyle(svg);
    const ahead = Math.abs(parseFloat(to.strokeDashoffset) - parseFloat(start.offset));
    const moves = "animate" in svg && Number.isFinite(ahead);
    const duration = brisk ? LAND_BRISK_MS : LAND_MS + ahead * LAND_MS_PER_UNIT;
    if (!brisk) onLanding?.(moves ? duration : 0);
    // Without the Web Animations API the dash is simply on the check.
    landing.current = moves
      ? svg.animate(
          [
            {
              strokeDashoffset: start.offset,
              strokeDasharray: start.dash,
              strokeOpacity: start.strength,
            },
            {
              strokeDashoffset: to.strokeDashoffset,
              strokeDasharray: to.strokeDasharray,
              strokeOpacity: to.strokeOpacity,
            },
          ],
          { duration, easing: LAND_EASING },
        )
      : null;
  }, [state, brisk, onLanding]);

  return (
    <svg
      ref={line}
      className={`${prefix}__spinner`}
      viewBox="0 0 24 24"
      data-state={state}
      aria-hidden="true"
      focusable="false"
    >
      <path d="M12 3A9 9 0 1 0 12 21A9 9 0 1 0 12 3A9 9 0 1 0 12 21A9 9 0 1 0 12 3C8.5 3 4 10 5.5 12.5l4.5 4.5 8.5-9" />
    </svg>
  );
}

/**
 * oneLine: one line of text that is never cut short. Where it is longer than its place, its ends
 * fade out and it slides slowly to its end and back, resting at each, so all of it can be read.
 * The module measures; each block's styles do the fading and the sliding on `__one-line`
 * (`data-long` while it is too long) from `--<prefix>-slide`, the way to go in px, and
 * `--<prefix>-slide-time`, the whole trip there and back.
 * Docs: https://airflib.com/docs/lib#one-line
 */
"use client";

import { useRef } from "react";

import type { CSSVariables } from "./css-variables";
import { useElementSize } from "./use-element-size";

// ── Constants ─────────────────────────────

/** How long the line rests at each end, and how long each pixel of its way takes. */
const SLIDE_REST_MS = 1400;
const SLIDE_MS_PER_PX = 24;
const UNMEASURED = { width: 0, height: 0 };

// ── Component ─────────────────────────────

export function OneLine({ prefix, text }: { prefix: string; text: string }) {
  const place = useRef<HTMLSpanElement>(null);
  const line = useRef<HTMLSpanElement>(null);
  const room = useElementSize(place, UNMEASURED, true).width;
  const length = useElementSize(line, UNMEASURED, true).width;
  const over = Math.max(0, length - room);
  const style: CSSVariables = {
    [`--${prefix}-slide`]: `${String(over)}px`,
    [`--${prefix}-slide-time`]: `${String(2 * SLIDE_REST_MS + over * SLIDE_MS_PER_PX)}ms`,
  };
  return (
    <span
      className={`${prefix}__one-line`}
      ref={place}
      data-long={over > 0 ? "" : undefined}
    >
      <span ref={line} style={style}>
        {text}
      </span>
    </span>
  );
}

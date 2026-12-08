/**
 * useEased: a number that eases to each new target over `duration` ms instead of jumping, slowing
 * as it arrives, so a setting switched in one step (a material, a mode) changes smoothly. With
 * reduced motion, or no duration, it jumps.
 * Docs: https://airflib.com/docs/lib#use-eased
 */
"use client";

import { useEffect, useRef, useState } from "react";

import { useReducedMotion } from "./use-reduced-motion";

/** The ease-out curve's power: a cubic, quick to leave and gentle to arrive. */
const EASE_POWER = 3;

export function useEased(target: number, duration: number): number {
  const reduced = useReducedMotion();
  const [value, setValue] = useState(target);
  const shown = useRef(target);

  useEffect(() => {
    const from = shown.current;
    if (from === target) return undefined;
    // Timed on the frames' own clock, from the first one: a frame's time can lie before the
    // moment the target changed, and counting from that moment would step backwards first.
    let start: number | undefined;
    let frame = requestAnimationFrame(function step(now) {
      start ??= now;
      const progress =
        reduced || duration <= 0 ? 1 : Math.min((now - start) / duration, 1);
      const eased = 1 - (1 - progress) ** EASE_POWER;
      // Exactly the target at the end: whoever asks whether it has landed compares the two.
      shown.current = progress < 1 ? from + (target - from) * eased : target;
      setValue(shown.current);
      if (progress < 1) frame = requestAnimationFrame(step);
    });
    return () => {
      cancelAnimationFrame(frame);
    };
  }, [target, duration, reduced]);

  return value;
}

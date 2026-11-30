/**
 * useCodeAnswer: your server's answer to a code, as a code input shows it. While `checking`, a wave
 * runs through the characters; an answer that comes in the middle of a pass waits for it to end,
 * every character at rest, so nothing on screen is ever cut off. Without `checking` the answer
 * shows at once. It also counts the wrong codes shown, so each shakes the boxes once.
 * Docs: https://airflib.com/docs/lib#use-code-answer
 */
"use client";

import { useLayoutEffect, useRef, useState } from "react";

import { useReducedMotion } from "./use-reduced-motion";

/** One pass of the wave through every box (the block's CSS spreads it to end inside this). */
export const WAVE_MS = 1000;

export interface CodeAnswer<Error, Success> {
  /** Counts each wrong code shown: a new one, or new words for it. */
  shakes: number;
  /** The wave runs: still checking, or finishing its pass. */
  waving: boolean;
  /** The answer to show now: nothing yet while the wave runs. */
  error: Error | false;
  success: Success | false;
}

export function useCodeAnswer<Error, Success>({
  checking,
  error,
  success,
}: {
  checking: boolean;
  error: Error | false;
  success: Success | false;
}): CodeAnswer<Error, Success> {
  const still = useReducedMotion();
  const waving = useCycleEnd(checking, still ? 0 : WAVE_MS);
  const shown = waving
    ? { error: false as const, success: false as const }
    : { error, success };
  const shakes = useShakes(shown.error);
  return { waving, shakes, ...shown };
}

/** Counts each time `error` turns on or changes its words. */
function useShakes(error: unknown): number {
  const [seen, setSeen] = useState({ error, shakes: 0 });
  if (seen.error !== error) setSeen({ error, shakes: seen.shakes + (error ? 1 : 0) });
  return seen.shakes;
}

/** `true` while `active`, and after it turns off until the loop of `cycleMs` then running ends. */
function useCycleEnd(active: boolean, cycleMs: number): boolean {
  const [held, setHeld] = useState(active);
  const startedAt = useRef<number | null>(null);
  if (active && !held) setHeld(true);

  // Before the frame the loop starts in, so a pass is never counted late.
  useLayoutEffect(() => {
    if (active) {
      startedAt.current ??= performance.now();
      return undefined;
    }
    if (!held) return undefined;
    const ran = performance.now() - (startedAt.current ?? performance.now());
    const left = cycleMs > 0 && ran > 0 ? cycleMs - (ran % cycleMs) : 0;
    const timer = window.setTimeout(() => {
      startedAt.current = null;
      setHeld(false);
    }, left);
    return () => {
      window.clearTimeout(timer);
    };
  }, [active, held, cycleMs]);

  return active || held;
}

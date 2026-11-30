/**
 * useTypewriter: types each line out, holds it, erases it, and moves to the next,
 * forever. It runs on the page's clock, so every copy of a block on the page (a catalog
 * card and the same block opened over it) shows the same letters at the same moment.
 * While `active` is false there are no letters. Made active again, or given other lines, it
 * lets what moved settle and types from the first letter, on a clock started then. With reduced
 * motion it shows the first line whole and never animates.
 * Docs: https://airflib.com/docs/lib#use-typewriter
 */
"use client";

import { useEffect, useMemo, useState } from "react";

// ── Constants ─────────────────────────────

const TYPE_MS = 90;
const ERASE_MS = 45;
const HOLD_MS = 1400;
const GAP_MS = 350;
/** What moved as it rested has landed by then: words rolled, a fold let go of near its end. */
const SETTLE_MS = 450;
/** Joins lines into one key; it is in nobody's words. */
const LINE_BREAK = "\n";

export interface TypewriterState {
  line: number;
  /** Characters of the current line on screen. */
  length: number;
  phase: "typing" | "erasing";
}

export const TYPEWRITER_START: TypewriterState = { line: 0, length: 0, phase: "typing" };

/** What happens next and how long to wait before it does. Pure, so it is easy to test. */
export function typewriterStep(
  state: TypewriterState,
  lines: readonly string[],
): { next: TypewriterState; delayMs: number } {
  const full = lines[state.line]?.length ?? 0;
  if (state.phase === "typing") {
    return state.length < full
      ? { next: { ...state, length: state.length + 1 }, delayMs: TYPE_MS }
      : { next: { ...state, phase: "erasing" }, delayMs: HOLD_MS };
  }
  return state.length > 0
    ? { next: { ...state, length: state.length - 1 }, delayMs: ERASE_MS }
    : {
        next: { line: (state.line + 1) % lines.length, length: 0, phase: "typing" },
        delayMs: GAP_MS,
      };
}

/**
 * Where the typing is `elapsedMs` into the cycle (it repeats forever), and how long until it next
 * changes. Pure: the same moment gives the same state, wherever it is asked.
 */
export function typewriterAt(
  elapsedMs: number,
  lines: readonly string[],
): { state: TypewriterState; untilNextMs: number } {
  const cycleMs = lines.reduce(
    (sum, line) => sum + line.length * (TYPE_MS + ERASE_MS) + HOLD_MS + GAP_MS,
    0,
  );
  let remaining = cycleMs > 0 ? elapsedMs % cycleMs : 0;
  let state = TYPEWRITER_START;
  for (;;) {
    const { next, delayMs } = typewriterStep(state, lines);
    if (remaining < delayMs || cycleMs === 0) {
      return { state, untilNextMs: delayMs - remaining };
    }
    remaining -= delayMs;
    state = next;
  }
}

export interface UseTypewriterOptions {
  lines: readonly string[];
  /** Run only while true (for example, while the block is on screen and open). */
  active: boolean;
  reducedMotion: boolean;
}

export function useTypewriter({
  lines,
  active,
  reducedMotion,
}: UseTypewriterOptions): string {
  const [state, setState] = useState(TYPEWRITER_START);
  // By their words: an array written inline is a new one on every render, yet the same lines.
  const key = lines.join(LINE_BREAK);
  const cycle = useMemo(() => (key === "" ? [] : key.split(LINE_BREAK)), [key]);
  const animate = active && !reducedMotion && cycle.length > 0;
  const [run, setRun] = useState({ key, animate, restarted: false });
  if (run.key !== key || run.animate !== animate) {
    setRun({ key, animate, restarted: true });
    setState(TYPEWRITER_START);
  }

  useEffect(() => {
    if (!animate) return;
    // Left alone it keeps the page's time, so every copy types as one; stopped, time of its own.
    const startedAt = run.restarted ? performance.now() + SETTLE_MS : 0;
    // Joining the page's cycle, it shows nothing until a line begins: never half a word at once.
    let waiting = !run.restarted;
    let timer = 0;
    const tick = () => {
      const { state: now, untilNextMs } = typewriterAt(
        performance.now() - startedAt,
        cycle,
      );
      if (waiting && now.phase === "typing" && now.length === 0) waiting = false;
      setState(waiting ? { ...now, length: 0 } : now);
      timer = window.setTimeout(tick, untilNextMs);
    };
    timer = window.setTimeout(tick, Math.max(0, startedAt - performance.now()));
    return () => {
      window.clearTimeout(timer);
    };
  }, [animate, cycle, run.restarted]);

  if (!active) return "";
  if (reducedMotion) return cycle[0] ?? "";
  return (cycle[state.line] ?? "").slice(0, state.length);
}

/**
 * useHoldCharge: a button that acts only once held. The charge runs 0 to 1 while it is held,
 * steps through its ticks (for sound or haptics), runs back when let go, and rests a moment once
 * full. The progress is written to a custom property on the element and nowhere else, so a hold
 * re-renders nothing and CSS draws whatever follows it.
 * Docs: https://airflib.com/docs/lib#use-hold-charge
 */
"use client";

import { type RefObject, useEffect, useRef, useLayoutEffect } from "react";

/** A full charge runs back in this long when let go; a part-filled one in its share of it. */
const DRAIN_MS = 800;
/** Confirmed, it is away this long, then comes back. */
const DONE_MS = 1000;
/** Decimals of the progress written to CSS: finer than any pixel a block draws from it. */
const PROGRESS_DECIMALS = 4;
/**
 * The charge as Daytriply's hold button steps its haptics: fifteen impacts at these shares of the
 * hold, closer together towards the end, growing from light through soft and medium to heavy.
 * Each strength is one short tap here, so the sound steps up the way the phone's hand does.
 */
export const TICKS = [
  { at: 0.06, strength: "light" },
  { at: 0.14, strength: "light" },
  { at: 0.22, strength: "soft" },
  { at: 0.3, strength: "soft" },
  { at: 0.38, strength: "soft" },
  { at: 0.46, strength: "medium" },
  { at: 0.54, strength: "medium" },
  { at: 0.62, strength: "medium" },
  { at: 0.7, strength: "medium" },
  { at: 0.77, strength: "medium" },
  { at: 0.83, strength: "heavy" },
  { at: 0.88, strength: "heavy" },
  { at: 0.92, strength: "heavy" },
  { at: 0.95, strength: "heavy" },
  { at: 0.98, strength: "heavy" },
] as const;

export type HoldPhase = "rest" | "holding" | "done";

export interface HoldChargeOptions {
  /** The custom property on the held element that takes the progress, 0 to 1. */
  property: `--${string}`;
  holdMs: number;
  /** A tick of the charge: -1 on the press, then the index into `TICKS`. */
  tick: (index: number) => void;
  letGo: () => void;
  done: () => void;
  onPhase: (phase: HoldPhase) => void;
}

/**
 * The hold on one element. A press while the charge runs back carries on from where it is.
 */
export function useHoldCharge(
  rootRef: RefObject<HTMLButtonElement | null>,
  options: HoldChargeOptions,
) {
  const latest = useRef(options);
  useLayoutEffect(() => {
    latest.current = options;
  });
  const state = useRef<{
    progress: number;
    phase: HoldPhase;
    frame: number;
    timer: number;
    nextTick: number;
  }>({
    progress: 0,
    phase: "rest",
    frame: 0,
    timer: 0,
    nextTick: 0,
  });

  useEffect(
    () => () => {
      cancelAnimationFrame(state.current.frame);
      window.clearTimeout(state.current.timer);
    },
    [],
  );

  const paint = (progress: number): void => {
    state.current.progress = progress;
    rootRef.current?.style.setProperty(
      latest.current.property,
      progress.toFixed(PROGRESS_DECIMALS),
    );
  };
  const enter = (phase: HoldPhase): void => {
    state.current.phase = phase;
    latest.current.onPhase(phase);
  };

  const finish = (): void => {
    const run = state.current;
    cancelAnimationFrame(run.frame);
    paint(1);
    enter("done");
    latest.current.done();
    // Away, it empties out of sight, so it comes back as new rather than running back.
    run.timer = window.setTimeout(() => {
      paint(0);
      enter("rest");
    }, DONE_MS);
  };

  const drain = (): void => {
    const run = state.current;
    cancelAnimationFrame(run.frame);
    const from = run.progress;
    const duration = DRAIN_MS * from;
    const startedAt = performance.now();
    const step = (now: number): void => {
      const t = duration <= 0 ? 1 : Math.min(1, (now - startedAt) / duration);
      // Unhurried: it eases off the mark, then settles into empty (half a cosine).
      paint((from * (1 + Math.cos(Math.PI * t))) / 2);
      if (t < 1) run.frame = requestAnimationFrame(step);
    };
    run.frame = requestAnimationFrame(step);
  };

  return {
    start(): void {
      const run = state.current;
      if (run.phase !== "rest" || rootRef.current?.disabled) return;
      cancelAnimationFrame(run.frame);
      enter("holding");
      latest.current.tick(-1);
      // Picks up from a ring still running back, so a quick second press is not punished.
      const startedAt = performance.now() - run.progress * latest.current.holdMs;
      run.nextTick = TICKS.findIndex((tick) => tick.at > run.progress);
      const step = (now: number): void => {
        const progress = Math.min(1, (now - startedAt) / latest.current.holdMs);
        paint(progress);
        while (run.nextTick >= 0 && run.nextTick < TICKS.length) {
          const tick = TICKS[run.nextTick];
          if (tick === undefined || progress < tick.at) break;
          latest.current.tick(run.nextTick);
          run.nextTick += 1;
        }
        if (progress >= 1) finish();
        else run.frame = requestAnimationFrame(step);
      };
      run.frame = requestAnimationFrame(step);
    },
    release(): void {
      if (state.current.phase !== "holding") return;
      enter("rest");
      latest.current.letGo();
      drain();
    },
    confirm(): void {
      if (state.current.phase === "done" || rootRef.current?.disabled) return;
      finish();
    },
  };
}

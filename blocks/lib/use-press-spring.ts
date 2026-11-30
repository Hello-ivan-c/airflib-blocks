/**
 * usePressSpring: a thing that gives under a press and springs back with weight. Pressed, it sinks
 * softly; let go, it is thrown up by `lift`, rises past its size, comes down a hair under it and
 * settles. One spring all the way (lib/spring), written to the element's `scale`, so a press in the
 * middle of it carries on from where it is and as fast as it moves. A tap shorter than the sink
 * still sinks first. Reduced motion keeps it still.
 * Docs: https://airflib.com/docs/lib#use-press-spring
 */
"use client";

import { type RefObject, useEffect, useMemo } from "react";

import { type Motion, spring, type Spring } from "./spring";
import { useReducedMotion } from "./use-reduced-motion";

// ── Constants ─────────────────────────────

const REST = 1;
const SUNK = 0.82;
/** In with the finger: quick, with no bounce. */
const SINK: Spring = { stiffness: 480, damping: 40 };
/** Out with weight: about half of critical damping, so it passes its size once each way and rests. */
const RELAX: Spring = { stiffness: 150, damping: 11 };
/** The shortest sink, however short the tap: long enough to be seen. */
const SINK_MS = 120;
/** Steps this short stay true to the curve on a slow frame. */
const STEPS_PER_S = 240;
const STEP_S = 1 / STEPS_PER_S;
/** A tab that was away comes back without a jump. */
const FRAME_MAX_S = 0.064;
const MS = 1000;
/** Closer and slower than this, it rests. */
const STILL = 0.0005;
const STILL_SPEED = 0.005;

export interface PressSpring {
  /** A finger or the mouse is down on it. */
  press: () => void;
  /** Let go, thrown up by `lift` (scale per second); 0 for a press that was taken back. */
  release: (lift: number) => void;
}

// ── Hook ──────────────────────────────────

export function usePressSpring(
  target: RefObject<HTMLElement | SVGElement | null>,
): PressSpring {
  const still = useReducedMotion();
  const motion = useMemo(() => createPressSpring(target, still), [target, still]);
  useEffect(() => motion.stop, [motion]);
  return motion;
}

// ── Internals ─────────────────────────────

function createPressSpring(
  target: RefObject<HTMLElement | SVGElement | null>,
  still: boolean,
): PressSpring & { stop: () => void } {
  const state: Motion = { value: REST, speed: 0 };
  let sunk = false;
  let sinceMs = 0;
  let letGo: number | undefined;
  let frame = 0;
  let last = 0;

  const tick = (now: number) => {
    frame = 0;
    if (sunk && letGo !== undefined && now - sinceMs >= SINK_MS) {
      sunk = false;
      // The finger lifts off it: what was left of the sink goes with the finger.
      state.speed = Math.max(state.speed, 0) + letGo;
      letGo = undefined;
    }
    const aim = sunk ? SUNK : REST;
    for (let left = Math.min((now - last) / MS, FRAME_MAX_S); left > 0; left -= STEP_S) {
      spring(state, aim, sunk ? SINK : RELAX, Math.min(left, STEP_S));
    }
    last = now;
    const rests =
      !sunk &&
      Math.abs(state.value - REST) < STILL &&
      Math.abs(state.speed) < STILL_SPEED;
    if (rests) {
      state.value = REST;
      state.speed = 0;
    }
    target.current?.style.setProperty("scale", rests ? "" : String(state.value));
    if (!rests) frame = requestAnimationFrame(tick);
  };
  const wake = () => {
    if (frame !== 0) return;
    last = performance.now();
    frame = requestAnimationFrame(tick);
  };
  const press = () => {
    if (still) return;
    sunk = true;
    letGo = undefined;
    sinceMs = performance.now();
    wake();
  };

  return {
    press,
    release(lift) {
      if (still) return;
      if (sunk) letGo = lift;
      else if (lift === 0) return;
      // Already on its way back (a touch leaves just before its click): thrown from there.
      else if (frame !== 0) state.speed = Math.max(state.speed, 0) + lift;
      // From the keyboard there was no finger: it sinks first all the same.
      else {
        press();
        letGo = lift;
      }
    },
    stop() {
      cancelAnimationFrame(frame);
      frame = 0;
      target.current?.style.removeProperty("scale");
    },
  };
}

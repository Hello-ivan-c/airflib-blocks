/**
 * useCardDeparture: which card just left the front, and where it is in its exit.
 * A looped deck lifts the card back through the deck (`lift`). A finite deck
 * throws it out where it stands (`leave`) and fades it as it flies, then returns it
 * to the end of the deck with a fade and a small swell (`enter`). The fade runs on
 * motion values, on the same clock as the flight, so the two never drift apart.
 * Docs: https://airflib.com/docs/lib#use-card-departure
 */
"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  animate,
  type AnimationPlaybackControls,
  type MotionValue,
  useMotionValue,
} from "motion/react";

import { THROW_MS } from "./card-throw";

// ── Constants ─────────────────────────────

/** Match --card-browse-stack-slot-duration. */
const LIFT_MS = 480;
const ENTER_MS = 300;
const MS_PER_SECOND = 1000;
/** The fade ends a little before the flight does, so the card is gone when it stops. */
const FADE_OUT_SHARE = 0.8;
const ENTER_SCALE_FROM = 0.94;

export type DeparturePhase = "lift" | "leave" | "enter";

export interface UseCardDepartureOptions {
  /** `true` lifts the card to the back; `false` throws it out and fades it back in. */
  loop: boolean;
  /** Skip the exit entirely; the deck just steps. */
  reducedMotion: boolean;
}

export interface CardDeparture {
  /** The card that is leaving, or null when the deck is at rest. */
  id: string | null;
  phase: DeparturePhase | null;
  /** Opacity and scale of the leaving card; bind them to it while `phase` is set. */
  fade: MotionValue<number>;
  swell: MotionValue<number>;
  /** Call as the deck steps, with the card that left the front. */
  start: (id: string) => void;
  /** Call when the thrown card has finished flying out. */
  exited: () => void;
}

export function useCardDeparture({
  loop,
  reducedMotion,
}: UseCardDepartureOptions): CardDeparture {
  const [departure, setDeparture] = useState<{
    id: string;
    phase: DeparturePhase;
  } | null>(null);
  const current = useRef(departure);
  const timer = useRef<number | null>(null);
  const running = useRef<AnimationPlaybackControls[]>([]);
  const fade = useMotionValue(1);
  const swell = useMotionValue(1);

  const set = useCallback((next: { id: string; phase: DeparturePhase } | null) => {
    current.current = next;
    setDeparture(next);
  }, []);
  /** Stop the pending timer and any running fade, so an older exit can never fight a newer one. */
  const clearTimer = useCallback(() => {
    if (timer.current !== null) window.clearTimeout(timer.current);
    timer.current = null;
    for (const controls of running.current) controls.stop();
    running.current = [];
  }, []);
  useEffect(() => clearTimer, [clearTimer]);

  const finish = useCallback(() => {
    fade.set(1);
    swell.set(1);
    set(null);
  }, [fade, swell, set]);

  const start = useCallback(
    (id: string) => {
      clearTimer();
      fade.set(1);
      swell.set(1);
      if (reducedMotion) return;
      if (loop) {
        set({ id, phase: "lift" });
        timer.current = window.setTimeout(finish, LIFT_MS);
        return;
      }
      set({ id, phase: "leave" });
      running.current = [
        animate(fade, 0, {
          duration: (THROW_MS * FADE_OUT_SHARE) / MS_PER_SECOND,
          ease: "easeOut",
        }),
      ];
    },
    [loop, reducedMotion, clearTimer, fade, swell, set, finish],
  );

  const exited = useCallback(() => {
    const leaving = current.current;
    if (leaving?.phase !== "leave") return;
    fade.set(0);
    swell.set(ENTER_SCALE_FROM);
    set({ id: leaving.id, phase: "enter" });
    const options = { duration: ENTER_MS / MS_PER_SECOND, ease: "easeOut" } as const;
    running.current = [animate(fade, 1, options), animate(swell, 1, options)];
    timer.current = window.setTimeout(finish, ENTER_MS);
  }, [fade, swell, set, finish]);

  return {
    id: departure?.id ?? null,
    phase: departure?.phase ?? null,
    fade,
    swell,
    start,
    exited,
  };
}

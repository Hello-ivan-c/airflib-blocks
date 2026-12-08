/**
 * useCardDeparture: the cards that just left the front, and where each is in its exit. Several
 * can be on their way at once: a quick run of flicks sends one after another, each on its own
 * pose (lib/card-pose) and its own clock. A looped deck lifts the card back through the deck
 * (`lift`). A finite deck throws it out where it stands (`leave`) and fades it as it flies, then
 * returns it to the end of the deck with a fade and a small swell (`enter`). The fade runs on
 * motion values, on the same clock as the flight, so the two never drift apart. How long a lifted
 * card takes to reach the back is the deck's own CSS glide, read as the card leaves (`liftVar`).
 * Docs: https://airflib.com/docs/lib#use-card-departure
 */
"use client";

import { type RefObject, useCallback, useEffect, useRef, useState } from "react";
import {
  animate,
  type AnimationPlaybackControls,
  type MotionValue,
  motionValue,
} from "motion/react";

import type { CardPose } from "./card-pose";
import { THROW_MS } from "./card-throw";
import { cssTime } from "./css-time";

// ── Constants ─────────────────────────────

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
  /** The deck's root: the time below is read from it. */
  root: RefObject<HTMLElement | null>;
  /**
   * Name of the CSS time the deck's cards glide to their new slots in, on `root` or above it
   * (lib/css-time): a looped card stays lifted for that long, whatever the page's theme makes it.
   */
  liftVar: string;
}

/** One card on its way: draw it from `pose`, and from `fade` and `swell` while it is thrown. */
export interface Departure {
  id: string;
  phase: DeparturePhase;
  pose: CardPose;
  fade: MotionValue<number>;
  swell: MotionValue<number>;
}

export interface CardDeparture {
  /** The card with this id, if it is on its way. */
  of: (id: string) => Departure | undefined;
  /** Call as the deck steps: the card that left, its pose, and when that pose has landed. */
  start: (id: string, pose: CardPose, settled: Promise<void>) => void;
  /** The card is in front again before it has landed: it is on its way no more. */
  cancel: (id: string) => void;
}

interface Running {
  timers: number[];
  animations: AnimationPlaybackControls[];
}

export function useCardDeparture({
  loop,
  reducedMotion,
  root,
  liftVar,
}: UseCardDepartureOptions): CardDeparture {
  const [departures, setDepartures] = useState<readonly Departure[]>([]);
  // What each departure has running, so a card sent again, or the deck going, stops it.
  const running = useRef(new Map<string, Running>());
  /** Each start gets its own token: a late promise of an older run never touches a newer one. */
  const tokens = useRef(new Map<string, object>());

  const stop = useCallback((id: string) => {
    const was = running.current.get(id);
    if (!was) return;
    for (const timer of was.timers) window.clearTimeout(timer);
    for (const animation of was.animations) animation.stop();
    running.current.delete(id);
  }, []);
  // The deck going: nothing runs on, and no exit still waiting for its card to land starts anew.
  useEffect(() => {
    const all = running.current;
    const live = tokens.current;
    return () => {
      for (const id of [...all.keys()]) stop(id);
      live.clear();
    };
  }, [stop]);

  const update = useCallback((id: string, next: Departure | null) => {
    setDepartures((list) => {
      const others = list.filter((departure) => departure.id !== id);
      return next ? [...others, next] : others;
    });
  }, []);

  const finish = useCallback(
    (id: string, token: object) => {
      if (tokens.current.get(id) !== token) return;
      stop(id);
      tokens.current.delete(id);
      update(id, null);
    },
    [stop, update],
  );

  const cancel = useCallback(
    (id: string) => {
      stop(id);
      tokens.current.delete(id);
      update(id, null);
    },
    [stop, update],
  );

  const start = useCallback(
    (id: string, pose: CardPose, settled: Promise<void>) => {
      // Sent again while still on its way, the card starts over; with reduced motion it just steps.
      cancel(id);
      if (reducedMotion) return;
      const token = {};
      tokens.current.set(id, token);
      const fade = motionValue(1);
      const swell = motionValue(1);
      const own: Running = { timers: [], animations: [] };
      running.current.set(id, own);
      const later = (ms: number) =>
        new Promise<void>((resolve) => {
          own.timers.push(window.setTimeout(resolve, ms));
        });
      const current = () => tokens.current.get(id) === token;

      if (loop) {
        update(id, { id, phase: "lift", pose, fade, swell });
        // Lifted until it has both sprung home and reached the back of the deck.
        void Promise.all([settled, later(cssTime(root.current, liftVar))]).then(() => {
          finish(id, token);
        });
        return;
      }
      update(id, { id, phase: "leave", pose, fade, swell });
      own.animations.push(
        animate(fade, 0, {
          duration: (THROW_MS * FADE_OUT_SHARE) / MS_PER_SECOND,
          ease: "easeOut",
        }),
      );
      void settled
        .then(() => {
          if (!current()) return undefined;
          fade.set(0);
          swell.set(ENTER_SCALE_FROM);
          update(id, { id, phase: "enter", pose, fade, swell });
          const options = {
            duration: ENTER_MS / MS_PER_SECOND,
            ease: "easeOut",
          } as const;
          own.animations.push(animate(fade, 1, options), animate(swell, 1, options));
          return later(ENTER_MS);
        })
        .then(() => {
          finish(id, token);
        });
    },
    [loop, reducedMotion, root, liftVar, cancel, update, finish],
  );

  const of = useCallback(
    (id: string) => departures.find((departure) => departure.id === id),
    [departures],
  );

  return { of, start, cancel };
}

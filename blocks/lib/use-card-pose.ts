/**
 * useCardPose: where a dragged card stands: its offset, its tilt, and how far it has been pulled
 * towards its threshold, as motion values the card is drawn from. It follows the finger, springs
 * back home, or flies out along a throw (lib/card-throw) and then resets. With reduced motion,
 * every glide becomes an instant reset.
 * Docs: https://airflib.com/docs/lib#use-card-pose
 */
"use client";

import { animate, type MotionValue, useMotionValue } from "motion/react";

import { clamp, type Point, THROW_MS, throwVector } from "./card-throw";

const SNAP_SPRING = { type: "spring", stiffness: 380, damping: 36, mass: 0.85 } as const;
const MS_PER_SECOND = 1000;
const TILT_PER_PX = 0.05;
const TILT_MAX_DEG = 12;

export interface CardPose {
  x: MotionValue<number>;
  y: MotionValue<number>;
  rotate: MotionValue<number>;
  /** 0→1 how far the card has been pulled, against the threshold. */
  pull: MotionValue<number>;
  /** Stand at this offset, tilted with it, and pulled against `threshold` px. */
  follow: (offset: Point, threshold: number) => void;
  /** Back to rest at once. */
  reset: () => void;
  /** Spring back to rest. */
  springHome: () => Promise<void>;
  /** Taken in hand: whatever was moving it stops where it is. */
  grab: () => void;
  /** Fly out along the throw (straight right when there is none), then reset. */
  throwOut: (velocity: Point) => Promise<void>;
}

export function useCardPose(reducedMotion: boolean): CardPose {
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const rotate = useMotionValue(0);
  const pull = useMotionValue(0);
  const tiltFor = (offsetX: number) =>
    clamp(offsetX * TILT_PER_PX, -TILT_MAX_DEG, TILT_MAX_DEG);

  const reset = () => {
    for (const value of [x, y, rotate, pull]) value.set(0);
  };

  const springHome = () => {
    if (reducedMotion) {
      reset();
      return Promise.resolve();
    }
    return Promise.all(
      [x, y, rotate, pull].map((value) => animate(value, 0, SNAP_SPRING)),
    ).then(() => undefined);
  };

  return {
    x,
    y,
    rotate,
    pull,
    follow: (offset, threshold) => {
      x.set(offset.x);
      y.set(offset.y);
      rotate.set(tiltFor(offset.x));
      pull.set(Math.min(1, Math.hypot(offset.x, offset.y) / Math.max(threshold, 1)));
    },
    reset,
    springHome,
    grab: () => {
      for (const value of [x, y, rotate, pull]) value.stop();
    },
    throwOut: (velocity) => {
      if (reducedMotion) return springHome();
      const carry = throwVector(velocity, { x: x.get(), y: y.get() });
      const flight = { duration: THROW_MS / MS_PER_SECOND, ease: "easeOut" } as const;
      const targetX = x.get() + carry.x;
      return Promise.all([
        animate(x, targetX, flight),
        animate(y, y.get() + carry.y, flight),
        animate(rotate, tiltFor(targetX), flight),
        animate(pull, 0, SNAP_SPRING),
      ]).then(reset);
    },
  };
}

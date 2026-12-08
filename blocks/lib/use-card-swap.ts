/**
 * useCardSwap: fling the front card past a threshold to send it away. Tap never swaps. On fling,
 * the departing card takes the pose it was dragged with (lib/card-pose) away with it: `onSwap`
 * hands that pose over, to stay on the card while it springs home (`exit: "return"`) or flies out
 * along the throw (`exit: "throw"`), and the next card gets a fresh one at once, so a quick second
 * flick is never lost while the first card is still on its way.
 * Docs: https://airflib.com/docs/lib#use-card-swap
 */
"use client";

import {
  type KeyboardEvent as ReactKeyboardEvent,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
  type RefObject,
  useEffect,
  useRef,
  useState,
} from "react";
import type { MotionValue } from "motion/react";

import { type CardPose, createCardPose } from "./card-pose";
import { THROW_MS } from "./card-throw";
import { cssTime } from "./css-time";
import { usePointerVelocity } from "./pointer-velocity";
import { screenScale } from "./screen-scale";
import { useBusyFor } from "./use-busy-for";
import { useStableCallback } from "./use-stable-callback";

// ── Constants ─────────────────────────────

const TAP_MOVE_PX = 10;
const DEFAULT_THRESHOLD_PX = 80;
/**
 * A release this fast (px/ms) is a flick and sends the card, however short the drag: a quick flick
 * should never land the card back in place. Below `FLICK_MIN_PX` of finger travel it is a tap that
 * slid.
 */
const FLING_VELOCITY = 0.35;
const FLICK_MIN_PX = 16;

export interface UseCardSwapOptions {
  /** The stack, unturned: a card is dragged in its px, however a scaled ancestor draws them. */
  rootRef: RefObject<HTMLElement | null>;
  /** Skip drag springs; still call `onSwap`. */
  reducedMotion: boolean;
  /** `return`: the card springs home into its new slot. `throw`: it flies out along the throw. @default "return" */
  exit?: "return" | "throw";
  /** Drag distance (px) before release commits. @default 80 */
  threshold?: number;
  /** The stack is out of reach: a card held just then is let go. @default false */
  paused?: boolean;
  /**
   * Name of the CSS time the cards glide to their new slots in, on `rootRef` or above it
   * (lib/css-time): with `exit: "return"`, a tap opens nothing until the swiped card has had that
   * long to settle. Left out, a tap is taken at once.
   */
  settleVar?: string;
  /**
   * Advance the deck. `leaving.pose` is the departing card's own from now on: keep the card drawn
   * from it until `leaving.settled`, when it has sprung home or flown out. Return the next card's
   * pose if it is itself still on its way (a short deck flicked fast): it is taken in hand from
   * where it is, never snapped home.
   */
  onSwap: (leaving: CardLeaving) => CardPose | undefined;
  /** Primary pointer down on the front card — press, before any drag. */
  onPress?: () => void;
  /** Press and release that barely moved: a tap, which never swaps. */
  onTap?: (() => void) | undefined;
}

export interface CardLeaving {
  pose: CardPose;
  /** Resolves when the card has sprung home or flown out (at once with reduced motion). */
  settled: Promise<void>;
}

export interface CardSwapKeys {
  /** → swaps; Enter and Space do what a tap does, or swap when there is no tap action. */
  onKeyDown: (event: ReactKeyboardEvent<HTMLElement>) => void;
}

export interface CardSwapBind {
  onPointerDown: (event: ReactPointerEvent<HTMLElement>) => void;
  onPointerMove: (event: ReactPointerEvent<HTMLElement>) => void;
  onPointerUp: (event: ReactPointerEvent<HTMLElement>) => void;
  onPointerCancel: (event: ReactPointerEvent<HTMLElement>) => void;
  onLostPointerCapture: () => void;
  onClick: (event: ReactMouseEvent<HTMLElement>) => void;
}

export interface CardSwapControls {
  x: MotionValue<number>;
  y: MotionValue<number>;
  rotate: MotionValue<number>;
  /** 0→1 how far the front card has been pulled (vs threshold). */
  pull: MotionValue<number>;
  bindFront: CardSwapBind;
  keys: CardSwapKeys;
}

export function useCardSwap({
  rootRef,
  reducedMotion,
  exit = "return",
  threshold = DEFAULT_THRESHOLD_PX,
  paused = false,
  settleVar,
  onSwap,
  onPress,
  onTap,
}: UseCardSwapOptions): CardSwapControls {
  const reduced = useRef(reducedMotion);
  useEffect(() => {
    reduced.current = reducedMotion;
  }, [reducedMotion]);
  const [pose, setPose] = useState(() => createCardPose(() => reduced.current));
  /** The pose the front card is dragged with, read by the handlers between renders. */
  const held = useRef(pose);

  const dragging = useRef(false);
  const flight = useBusyFor();
  const origin = useRef({ x: 0, y: 0 });
  /** Screen px to one of the stack's, as it was when this drag began. */
  const scale = useRef(1);
  const pointerStart = useRef({ x: 0, y: 0 });
  const {
    velocity,
    begin: beginVelocity,
    sample: sampleVelocity,
    release: releaseVelocity,
  } = usePointerVelocity();
  // The latest callbacks and threshold, so the handlers below never go stale.
  const latest = useRef({ onSwap, onPress, onTap, threshold });
  useEffect(() => {
    latest.current = { onSwap, onPress, onTap, threshold };
  }, [onSwap, onPress, onTap, threshold]);

  const commit = () => {
    // A tap just after a swipe opens nothing; a swipe is always taken.
    const settleMs = settleVar ? cssTime(rootRef.current, settleVar) : 0;
    flight.start(reducedMotion ? 0 : exit === "throw" ? THROW_MS : settleMs);
    const leaving = held.current;
    const settled =
      exit === "throw"
        ? leaving.throwOut({
            x: velocity.current.x / scale.current,
            y: velocity.current.y / scale.current,
          })
        : leaving.springHome();
    const next =
      latest.current.onSwap({ pose: leaving, settled }) ??
      createCardPose(() => reduced.current);
    held.current = next;
    setPose(next);
  };

  /** A tap opens nothing while a card is still on its way out. */
  const tap = () => {
    if (!flight.isBusy()) latest.current.onTap?.();
  };

  const onPointerDown = (event: ReactPointerEvent<HTMLElement>) => {
    if (!event.isPrimary) return;
    const inHand = held.current;
    inHand.grab();
    dragging.current = true;
    pointerStart.current = { x: event.clientX, y: event.clientY };
    scale.current = rootRef.current ? screenScale(rootRef.current) : 1;
    origin.current = {
      x: event.clientX / scale.current - inHand.x.get(),
      y: event.clientY / scale.current - inHand.y.get(),
    };
    beginVelocity(event);
    event.currentTarget.setPointerCapture(event.pointerId);
    latest.current.onPress?.();
  };

  const onPointerMove = (event: ReactPointerEvent<HTMLElement>) => {
    if (!dragging.current || !event.isPrimary) return;
    sampleVelocity(event);
    held.current.follow(
      {
        x: event.clientX / scale.current - origin.current.x,
        y: event.clientY / scale.current - origin.current.y,
      },
      latest.current.threshold,
    );
  };

  const releaseCapture = (event: ReactPointerEvent<HTMLElement>) => {
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
  };

  const endPointer = (event: ReactPointerEvent<HTMLElement>) => {
    if (!dragging.current || !event.isPrimary) return;
    dragging.current = false;
    releaseCapture(event);
    releaseVelocity(event);

    const fingerTravel = Math.hypot(
      event.clientX - pointerStart.current.x,
      event.clientY - pointerStart.current.y,
    );
    if (fingerTravel < TAP_MOVE_PX) {
      // Caught on its way home, it goes on from where it was caught.
      void held.current.springHome();
      tap();
      return;
    }

    const cardTravel = Math.hypot(held.current.x.get(), held.current.y.get());
    const speed = Math.hypot(velocity.current.x, velocity.current.y);
    const flung =
      cardTravel > latest.current.threshold ||
      (speed > FLING_VELOCITY && fingerTravel > FLICK_MIN_PX);

    if (flung) commit();
    else void held.current.springHome();
  };

  // The browser taking the gesture over (a scroll, a call coming in) and capture that ends with
  // no pointerup (released outside the document): rest the card, never commit.
  const rest = (event?: ReactPointerEvent<HTMLElement>) => {
    if (!dragging.current || (event && !event.isPrimary)) return;
    dragging.current = false;
    if (event) releaseCapture(event);
    void held.current.springHome();
  };
  const letGo = useStableCallback(() => {
    rest();
  });
  useEffect(() => {
    if (paused) letGo();
  }, [paused, letGo]);

  // A pointer's own click (detail ≥ 1) was already handled on the pointer. Only a bare click,
  // from assistive tech or the demo, is a tap here.
  const onClick = (event: ReactMouseEvent<HTMLElement>) => {
    if (event.detail !== 0) return;
    latest.current.onPress?.();
    tap();
  };

  const onKeyDown = (event: ReactKeyboardEvent<HTMLElement>) => {
    const activate = event.key === "Enter" || event.key === " ";
    // A key throws straight, with no speed left over from the last fling.
    velocity.current = { x: 0, y: 0 };
    if (event.key === "ArrowRight") commit();
    else if (activate) (latest.current.onTap ? tap : commit)();
    else return;
    event.preventDefault();
  };

  return {
    x: pose.x,
    y: pose.y,
    rotate: pose.rotate,
    pull: pose.pull,
    keys: { onKeyDown },
    bindFront: {
      onPointerDown,
      onPointerMove,
      onPointerUp: endPointer,
      onPointerCancel: rest,
      onLostPointerCapture: () => {
        rest();
      },
      onClick,
    },
  };
}

/**
 * useCardSwap: fling the front card past a threshold to send it away. Tap never swaps. On fling,
 * `onSwap` runs while the drag pose is still on the departing card; the pose (lib/use-card-pose)
 * then springs home (`exit: "return"`) or flies out along the throw (`exit: "throw"`).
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
} from "react";
import type { MotionValue } from "motion/react";

import { THROW_MS } from "./card-throw";
import { usePointerVelocity } from "./pointer-velocity";
import { screenScale } from "./screen-scale";
import { useBusyFor } from "./use-busy-for";
import { useCardPose } from "./use-card-pose";
import { useStableCallback } from "./use-stable-callback";

// ── Constants ─────────────────────────────

const TAP_MOVE_PX = 10;
const DEFAULT_THRESHOLD_PX = 80;
const FLING_VELOCITY = 0.55;
/** Match --card-browse-stack-slot-duration. */
const SETTLE_MS = 480;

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
   * Advance the deck. Called while drag pose is still bound to the departing
   * card — parent should keep x/y on that card until the spring finishes.
   */
  onSwap: () => void;
  /** Primary pointer down on the front card — press, before any drag. */
  onPress?: () => void;
  /** A thrown card has gone: flown out, or at once with reduced motion. Never called for `exit: "return"`. */
  onExited?: () => void;
  /** Press and release that barely moved: a tap, which never swaps. */
  onTap?: (() => void) | undefined;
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
  onSwap,
  onPress,
  onExited,
  onTap,
}: UseCardSwapOptions): CardSwapControls {
  const pose = useCardPose(reducedMotion);
  const { x, y } = pose;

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
  const latest = useRef({ onSwap, onPress, onExited, onTap, threshold });
  useEffect(() => {
    latest.current = { onSwap, onPress, onExited, onTap, threshold };
  }, [onSwap, onPress, onExited, onTap, threshold]);

  const commit = () => {
    if (flight.isBusy()) return;
    flight.start(reducedMotion ? 0 : exit === "throw" ? THROW_MS : SETTLE_MS);
    latest.current.onSwap();
    if (exit === "throw") {
      const thrown = {
        x: velocity.current.x / scale.current,
        y: velocity.current.y / scale.current,
      };
      void pose.throwOut(thrown).then(() => latest.current.onExited?.());
    } else {
      void pose.springHome();
    }
  };

  /** A tap opens nothing while a card is still on its way out. */
  const tap = () => {
    if (!flight.isBusy()) latest.current.onTap?.();
  };

  const onPointerDown = (event: ReactPointerEvent<HTMLElement>) => {
    if (!event.isPrimary || flight.isBusy()) return;
    pose.grab();
    dragging.current = true;
    pointerStart.current = { x: event.clientX, y: event.clientY };
    scale.current = rootRef.current ? screenScale(rootRef.current) : 1;
    origin.current = {
      x: event.clientX / scale.current - x.get(),
      y: event.clientY / scale.current - y.get(),
    };
    beginVelocity(event);
    event.currentTarget.setPointerCapture(event.pointerId);
    latest.current.onPress?.();
  };

  const onPointerMove = (event: ReactPointerEvent<HTMLElement>) => {
    if (!dragging.current || !event.isPrimary) return;
    sampleVelocity(event);
    pose.follow(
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
      void pose.springHome();
      tap();
      return;
    }

    const cardTravel = Math.hypot(x.get(), y.get());
    const speed = Math.hypot(velocity.current.x, velocity.current.y);
    const flung = cardTravel > latest.current.threshold || speed > FLING_VELOCITY;

    if (flung) commit();
    else void pose.springHome();
  };

  // The browser taking the gesture over (a scroll, a call coming in) and capture that ends with
  // no pointerup (released outside the document): rest the card, never commit.
  const rest = (event?: ReactPointerEvent<HTMLElement>) => {
    if (!dragging.current || (event && !event.isPrimary)) return;
    dragging.current = false;
    if (event) releaseCapture(event);
    void pose.springHome();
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
    x,
    y,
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

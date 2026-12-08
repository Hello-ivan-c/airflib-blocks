/**
 * Card stack: a deck of cards you fling through, flat or isometric.
 * Fling the front card away for the next one; tap it, or press Enter, to open it.
 * Docs: https://airflib.com/components/card-stack
 */
"use client";

import { useCallback, useEffect, useId, useRef } from "react";
import { motion, useMotionValueEvent } from "motion/react";

import { deckSlot, deckStyle, STACK_DEPTH_MAX } from "../../lib/card-deck";
import { CardContent, faceStyle } from "../../lib/card-face";
import { cssTime } from "../../lib/css-time";
import { SAMPLE_TRIPS } from "../../lib/sample-trips";
import { useCardDeck } from "../../lib/use-card-deck";
import { useCardDeparture } from "../../lib/use-card-departure";
import { useCardSwap } from "../../lib/use-card-swap";
import { useImageAccents } from "../../lib/use-image-accent";
import { useMergedRef } from "../../lib/use-merged-ref";
import { useReducedMotion } from "../../lib/use-reduced-motion";
import { useSound } from "../../lib/use-sound";
import { useStableCallback } from "../../lib/use-stable-callback";
import type { CardStackProps } from "./card-stack.types";
import "./card-stack.css";

// ── Constants ─────────────────────────────

const PREFIX = "card-stack";
/** The time the deck's cards glide to their new slots in (card-stack.css), read where code waits for it. */
const SLOT_DURATION_VAR = "--card-stack-slot-duration";
/** A new front card has played out this long after that glide. */
const SETTLE_MARGIN_MS = 80;
const SWAP_THRESHOLD_PX = 48;
const PULL_FRACTION_DIGITS = 3;
const SWAP_SOUND = {
  muffle: 0.18,
  durationMs: 800,
  gain: 0.14,
  playbackRate: 1.05,
} as const;
const TICK_SOUND = {
  muffle: 0.3,
  durationMs: 10,
  gain: 0.15,
  playbackRate: 1.48,
} as const;

// ── Component ─────────────────────────────

export function CardStack({
  items = SAMPLE_TRIPS,
  value,
  defaultValue = 0,
  onValueChange,
  onSwap,
  onOpen,
  onSettle,
  open = false,
  frontHidden = false,
  frontRef,
  layout = "deck",
  loop = true,
  angleX,
  angleY,
  radius,
  content = true,
  sound = true,
  ref,
  className,
  style,
  ...rest
}: CardStackProps) {
  const reducedMotion = useReducedMotion();
  // Your sound here: each `useSound` plays what lib/use-sound's `YOUR_SOUND` does.
  const playSwap = useSound("swipe", SWAP_SOUND);
  const playTick = useSound("switch", TICK_SOUND);
  const uid = useId();
  const rootRef = useRef<HTMLDivElement | null>(null);
  const rootRefs = useMergedRef(rootRef, ref);
  const { total, front, active, setIndex } = useCardDeck({
    items,
    value,
    defaultValue,
    onValueChange,
  });
  const accents = useImageAccents(items);
  const departure = useCardDeparture({
    loop,
    reducedMotion,
    root: rootRef,
    liftVar: SLOT_DURATION_VAR,
  });
  const swap = useCardSwap({
    rootRef,
    reducedMotion,
    exit: loop ? "return" : "throw",
    threshold: SWAP_THRESHOLD_PX,
    paused: open,
    settleVar: SLOT_DURATION_VAR,
    onSwap: ({ pose, settled }) => {
      if (total === 0) return undefined;
      const leaving = items[front];
      if (leaving) departure.start(leaving.id, pose, settled);
      onSwap?.(front);
      const nextIndex = (front + 1) % total;
      setIndex(nextIndex);
      if (sound) playSwap();
      // Flicked round a short deck faster than a card lands: it comes to the front on its own pose.
      const next = items[nextIndex];
      const back = next && next.id !== leaving?.id ? departure.of(next.id) : undefined;
      if (back?.phase !== "lift") return undefined;
      departure.cancel(back.id);
      return back.pose;
    },
    onPress: () => {
      if (sound) playTick();
    },
    onTap: onOpen
      ? () => {
          // A hidden front card opens nothing: what stands in for it is still folding back.
          if (!frontHidden) onOpen(front);
        }
      : undefined,
  });
  const showPull = useCallback((pull: number) => {
    rootRef.current?.style.setProperty(
      "--card-stack-pull",
      pull.toFixed(PULL_FRACTION_DIGITS),
    );
  }, []);
  useMotionValueEvent(swap.pull, "change", showPull);
  // Each swipe brings the front card a pose of its own, which says nothing until it changes:
  // written here as it arrives, so the card behind starts unpulled.
  useEffect(() => {
    showPull(swap.pull.get());
  }, [swap.pull, showPull]);

  // A new front card has settled once the cards have glided to their slots: how long that takes is
  // the deck's own CSS glide, read as it starts. Another change on the way starts the wait again.
  const settle = useStableCallback((index: number) => {
    onSettle?.(index);
  });
  const settledFront = useRef(front);
  useEffect(() => {
    if (settledFront.current === front) return;
    const glideMs = cssTime(rootRef.current, SLOT_DURATION_VAR);
    const timer = window.setTimeout(() => {
      settledFront.current = front;
      settle(front);
    }, glideMs + SETTLE_MARGIN_MS);
    return () => {
      window.clearTimeout(timer);
    };
  }, [front, settle]);

  return (
    <div
      {...rest}
      ref={rootRefs}
      className={className ? `card-stack ${className}` : "card-stack"}
      style={deckStyle(PREFIX, { layout, angleX, angleY, radius }, style)}
      data-layout={layout}
      data-count={String(total)}
      data-open={open ? "" : undefined}
      data-front-hidden={open || frontHidden ? "" : undefined}
      role="listbox"
      aria-orientation="horizontal"
      aria-label={active ? active.title : "Cards"}
      aria-activedescendant={active ? `${uid}-${active.id}` : undefined}
      tabIndex={open ? -1 : 0}
      {...(open ? {} : swap.keys)}
    >
      {items.map((item, itemIndex) => {
        const away = departure.of(item.id);
        // A thrown card keeps the front pose while it flies; it only takes its back slot afterwards.
        const leaving = away?.phase === "leave";
        const slot = leaving ? 0 : deckSlot(itemIndex, front, total, STACK_DEPTH_MAX);
        if (slot === null) return null;
        const isFront = slot === 0 && !leaving;
        // A card on its way is drawn from its own pose; the front from the one it is dragged with,
        // open or not: unbound while something is open out of it, it would come back drawn where a
        // tap left it.
        const pose = away && away.phase !== "enter" ? away.pose : isFront ? swap : null;

        return (
          <div
            key={item.id}
            ref={isFront ? frontRef : undefined}
            className="card-stack__slot"
            role="presentation"
            data-slot={String(slot)}
            data-role={isFront ? "front" : "behind"}
            data-lift={away ? "" : undefined}
            data-phase={away && !loop ? away.phase : undefined}
          >
            <motion.div
              id={`${uid}-${item.id}`}
              className="card-stack__card"
              role="option"
              aria-label={item.title}
              aria-selected={isFront}
              aria-hidden={!isFront && !away}
              data-active={isFront ? "" : undefined}
              style={{
                // Always explicit: a card let go of the drag or the fade is written back, not left mid-flight.
                ...(pose
                  ? { x: pose.x, y: pose.y, rotate: pose.rotate }
                  : { x: 0, y: 0, rotate: 0 }),
                ...(away && !loop
                  ? { opacity: away.fade, scale: away.swell }
                  : { opacity: 1, scale: 1 }),
                ...faceStyle(PREFIX, item, accents),
              }}
              {...(!open && isFront ? swap.bindFront : {})}
            >
              <CardContent prefix={PREFIX} face={item} text={content} />
            </motion.div>
          </div>
        );
      })}
    </div>
  );
}

/**
 * Card browse's deck: fling the front card away and the next steps forward; a tap reports it.
 * Docs: https://airflib.com/components/card-browse
 */
"use client";

import { type Ref, useId, useRef } from "react";
import { motion, useMotionValueEvent } from "motion/react";

import {
  type DeckItem,
  deckSlot,
  deckStyle,
  STACK_DEPTH_MAX,
} from "../../../lib/card-deck";
import { CardContent, faceStyle } from "../../../lib/card-face";
import { useCardDeck } from "../../../lib/use-card-deck";
import { useCardDeparture } from "../../../lib/use-card-departure";
import { useCardSwap } from "../../../lib/use-card-swap";
import { useImageAccents } from "../../../lib/use-image-accent";
import { useReducedMotion } from "../../../lib/use-reduced-motion";
import { useSound } from "../../../lib/use-sound";
import type { CardBrowseLayout } from "../card-browse.types";
import "./stack.css";

// ── Constants ─────────────────────────────

const PREFIX = "card-browse-stack";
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

// ── Types ─────────────────────────────────

interface StackProps {
  items: readonly DeckItem[];
  value: number;
  onValueChange: (index: number) => void;
  onSwap: ((index: number) => void) | undefined;
  onOpen: ((index: number) => void) | undefined;
  /** The front card steps aside for the row, the cards behind give way, swipes pause. */
  open: boolean;
  /** The row is still over the front card: it stays hidden until that lands. */
  frontHidden: boolean;
  frontRef: Ref<HTMLDivElement>;
  layout: CardBrowseLayout;
  loop: boolean;
  angleX: number | undefined;
  angleY: number | undefined;
  content: boolean;
  sound: boolean;
}

// ── Component ─────────────────────────────

export function CardBrowseStack({
  items,
  value,
  onValueChange,
  onSwap,
  onOpen,
  open,
  frontHidden,
  frontRef,
  layout,
  loop,
  angleX,
  angleY,
  content,
  sound,
}: StackProps) {
  const reducedMotion = useReducedMotion();
  // Your sound here: each `useSound` plays what lib/use-sound's `YOUR_SOUND` does.
  const playSwap = useSound("swipe", SWAP_SOUND);
  const playTick = useSound("switch", TICK_SOUND);
  const uid = useId();
  const rootRef = useRef<HTMLDivElement | null>(null);
  const { total, front, active, setIndex } = useCardDeck({
    items,
    value,
    defaultValue: value,
    onValueChange,
  });
  const accents = useImageAccents(items);
  const departure = useCardDeparture({ loop, reducedMotion });
  const swap = useCardSwap({
    rootRef,
    reducedMotion,
    exit: loop ? "return" : "throw",
    threshold: SWAP_THRESHOLD_PX,
    paused: open,
    onSwap: () => {
      if (total === 0) return;
      const leaving = items[front];
      if (leaving) departure.start(leaving.id);
      onSwap?.(front);
      setIndex((front + 1) % total);
      if (sound) playSwap();
    },
    onPress: () => {
      if (sound) playTick();
    },
    onExited: departure.exited,
    onTap: onOpen
      ? () => {
          onOpen(front);
        }
      : undefined,
  });
  useMotionValueEvent(swap.pull, "change", (next) => {
    rootRef.current?.style.setProperty(
      "--card-browse-stack-pull",
      next.toFixed(PULL_FRACTION_DIGITS),
    );
  });

  return (
    <div
      ref={rootRef}
      className="card-browse-stack"
      style={deckStyle(PREFIX, { layout, angleX, angleY })}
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
        const lifting = item.id === departure.id;
        // A thrown card keeps the front pose while it flies; it only takes its back slot afterwards.
        const leaving = lifting && departure.phase === "leave";
        const slot = leaving ? 0 : deckSlot(itemIndex, front, total, STACK_DEPTH_MAX);
        if (slot === null) return null;
        const isFront = slot === 0 && !leaving;
        // The new front is grabbable as soon as the thrown card has left the shared pose.
        const holdsPose = departure.phase === "lift" || departure.phase === "leave";
        const drag =
          !open && ((lifting && departure.phase !== "enter") || (isFront && !holdsPose));

        return (
          <div
            key={item.id}
            ref={isFront ? frontRef : undefined}
            className="card-browse-stack__slot"
            role="presentation"
            data-slot={String(slot)}
            data-role={isFront ? "front" : "behind"}
            data-lift={lifting ? "" : undefined}
            data-phase={lifting && !loop ? departure.phase : undefined}
          >
            <motion.div
              id={`${uid}-${item.id}`}
              className="card-browse-stack__card"
              role="option"
              aria-label={item.title}
              aria-selected={isFront}
              aria-hidden={!isFront && !lifting}
              data-active={isFront ? "" : undefined}
              style={{
                // Always explicit: a card let go of the drag or the fade is written back, not left mid-flight.
                ...(drag
                  ? { x: swap.x, y: swap.y, rotate: swap.rotate }
                  : { x: 0, y: 0, rotate: 0 }),
                ...(lifting && !loop
                  ? { opacity: departure.fade, scale: departure.swell }
                  : { opacity: 1, scale: 1 }),
                ...faceStyle(PREFIX, item, accents),
              }}
              {...(!open && isFront && !holdsPose ? swap.bindFront : {})}
            >
              <CardContent prefix={PREFIX} face={item} text={content} />
            </motion.div>
          </div>
        );
      })}
    </div>
  );
}

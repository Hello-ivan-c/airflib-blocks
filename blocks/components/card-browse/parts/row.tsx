/**
 * Card browse's open row: one card per swipe, photos trailing their cards, opened out of the
 * deck's front card and folded back into it.
 * Docs: https://airflib.com/components/card-browse
 */
"use client";

import { type RefObject, useRef, useState } from "react";

import { CardContent, faceStyle } from "../../../lib/card-face";
import { CardStories } from "../../../lib/card-stories";
import { clamp } from "../../../lib/card-throw";
import type { RowCard } from "../../../lib/card-deck";
import type { CSSVariables } from "../../../lib/css-variables";
import { useImageAccents } from "../../../lib/use-image-accent";
import { usePressFlash } from "../../../lib/use-press-flash";
import { useReducedMotion } from "../../../lib/use-reduced-motion";
import { useRowPan } from "../../../lib/use-row-pan";
import { playPressSound, useSound } from "../../../lib/use-sound";
import { useUnfoldFrom } from "../../../lib/use-unfold-from";
import "./row.css";

// ── Constants ─────────────────────────────

const PREFIX = "card-browse-row";
/** Below this, the row folding away counts as folding from its first card. */
const AWAY_FROM_FIRST = 0.5;
const CLOSE_SOUND = { cancel: 0.48, durationMs: 11, gain: 0.5 } as const;
/** The same press sound as the deck, so the two sound like one thing. */
const TICK_SOUND = {
  muffle: 0.3,
  durationMs: 10,
  gain: 0.15,
  playbackRate: 1.48,
} as const;

// ── Types ─────────────────────────────────

interface RowProps {
  items: readonly RowCard[];
  value: number;
  onValueChange: (index: number) => void;
  open: boolean;
  /** Fold back into the deck; left out, the row stands open, with no Close. */
  onClose: (() => void) | undefined;
  /** The row has finished unfolding (`true`) or folding (`false`). */
  onSettle: (open: boolean) => void;
  /** The deck's front card, which it opens out of and folds back into. */
  from: RefObject<HTMLDivElement | null>;
  content: boolean;
  buttonLabel: string;
  onSelect: (index: number) => void;
  stories: boolean;
  storyMs: number;
  sound: boolean;
}

// ── Component ─────────────────────────────

export function CardBrowseRow({
  items,
  value,
  onValueChange,
  open,
  onClose,
  onSettle,
  from,
  content,
  buttonLabel,
  onSelect,
  stories,
  storyMs,
  sound,
}: RowProps) {
  const reducedMotion = useReducedMotion();
  // Your sound here: each `useSound` plays what lib/use-sound's `YOUR_SOUND` does.
  const playClose = useSound("tap-cancel", CLOSE_SOUND);
  const playTick = useSound("switch", TICK_SOUND);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const trackRef = useRef<HTMLDivElement | null>(null);
  const closeRef = useRef<HTMLButtonElement | null>(null);
  const flash = usePressFlash(closeRef);
  const accents = useImageAccents(items);
  const index = clamp(Math.floor(value), 0, Math.max(items.length - 1, 0));

  // `data-open` is set by the hook, not rendered: it first writes where `from` stands, so the row
  // unfolds from (and folds into) that element as it is right now.
  useUnfoldFrom({ prefix: PREFIX, opener: rootRef, focusTarget: trackRef, from, open });

  const pan = useRowPan({
    open,
    count: items.length,
    index,
    onIndexChange: onValueChange,
    root: rootRef,
    slotSelector: ".card-browse-row__slot",
    gapVar: "--card-browse-gap",
    shrinkVar: "--card-browse-row-shrink",
    posVar: "--card-browse-row-pos",
    // Escape reads as a press of Close: the same sound, the same small squeeze, then it folds.
    onClose: onClose
      ? () => {
          if (sound) playClose();
          flash(onClose);
        }
      : undefined,
    onPress: () => {
      if (sound) playTick();
    },
    onSettle,
    reducedMotion,
  });
  const current = items[index];
  // Only as it first stood: from then on the hook alone changes the attribute.
  const [openAtFirst] = useState(open);

  return (
    <div
      ref={rootRef}
      className="card-browse-row"
      data-open={openAtFirst ? "" : undefined}
      data-morphing={pan.morphing ? "" : undefined}
      data-folding={pan.morphing && !open ? "" : undefined}
      data-away={
        pan.morphing && !open && pan.pos.get() > AWAY_FROM_FIRST ? "" : undefined
      }
      data-from=""
      data-actions={content ? "" : undefined}
    >
      {onClose ? (
        <button
          ref={closeRef}
          type="button"
          className="card-browse-row__close"
          inert={!open}
          // Beside the track, not in it: Escape and the arrows work from here too.
          onKeyDown={pan.bind.onKeyDown}
          onPointerDown={(event) => {
            event.stopPropagation();
            if (sound) playPressSound(playClose, event);
          }}
          onClick={(event) => {
            event.stopPropagation();
            if (sound) playPressSound(playClose, event);
            onClose();
          }}
        >
          Close
        </button>
      ) : null}
      <div
        ref={trackRef}
        className="card-browse-row__track"
        // A toolbar, not a listbox: the cards hold buttons. One tab stop, arrows move through cards.
        role="toolbar"
        aria-orientation="horizontal"
        aria-label={current ? current.title : "Cards"}
        tabIndex={0}
        {...(open ? pan.bind : {})}
      >
        <span className="card-browse-row__status" aria-live="polite">
          {current
            ? `${String(index + 1)} of ${String(items.length)}: ${current.title}`
            : ""}
        </span>
        {items.map((item, position) => {
          const slotStyle: CSSVariables = { "--card-browse-row-i": position };
          return (
            <div
              key={item.id}
              className="card-browse-row__slot"
              style={slotStyle}
              role="presentation"
              data-cover={position === 0 ? "" : undefined}
              data-current={position === index ? "" : undefined}
              // Only the card in focus is reachable; a press on another still lands on the track.
              inert={!open || position !== index}
            >
              <div
                className="card-browse-row__card"
                role="group"
                aria-roledescription="slide"
                aria-label={`${String(position + 1)} of ${String(items.length)}`}
                style={faceStyle(PREFIX, item, accents)}
              >
                <CardContent
                  prefix={PREFIX}
                  face={item}
                  text={content}
                  action={
                    content ? (
                      <button
                        type="button"
                        className="card-browse-row__action"
                        onPointerDown={(event) => {
                          event.stopPropagation();
                        }}
                        onClick={() => {
                          onSelect(position);
                        }}
                      >
                        {buttonLabel}
                      </button>
                    ) : null
                  }
                />
                {stories && item.image ? (
                  <CardStories
                    prefix={PREFIX}
                    photos={[item.image, ...(item.stories ?? [])]}
                    durationMs={storyMs}
                    plays={open && !pan.morphing && position === index}
                    rests={open ? position !== index : position === 0 || !pan.morphing}
                  />
                ) : null}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

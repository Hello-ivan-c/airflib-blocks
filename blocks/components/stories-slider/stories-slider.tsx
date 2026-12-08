/**
 * Stories slider: a row of photo cards, one per swipe, the one in the middle playing its photos as
 * stories; it can unfold out of any element and fold back into it.
 * Swipe or use the arrows for the next card; tap a card's edges to turn its photos; Close or Escape folds it.
 * Docs: https://airflib.com/components/stories-slider
 */
"use client";

import { useRef, useState } from "react";

import { CardContent, faceStyle } from "../../lib/card-face";
import { CardStories, STORY_MS } from "../../lib/card-stories";
import { clamp } from "../../lib/card-throw";
import type { CSSVariables } from "../../lib/css-variables";
import { SAMPLE_TRIPS } from "../../lib/sample-trips";
import { useControllable } from "../../lib/use-controllable";
import { useImageAccents } from "../../lib/use-image-accent";
import { useMergedRef } from "../../lib/use-merged-ref";
import { usePressFlash } from "../../lib/use-press-flash";
import { useReducedMotion } from "../../lib/use-reduced-motion";
import { useRowPan } from "../../lib/use-row-pan";
import { playPressSound, useSound } from "../../lib/use-sound";
import { useUnfoldFrom } from "../../lib/use-unfold-from";
import type { StoriesSliderProps } from "./stories-slider.types";
import "./stories-slider.css";
import "./stories-slider-stories.css";

// ── Constants ─────────────────────────────

const PREFIX = "stories-slider";
/** Below this, the row folding away counts as folding from its first card. */
const AWAY_FROM_FIRST = 0.5;
const CLOSE_SOUND = { cancel: 0.48, durationMs: 11, gain: 0.5 } as const;
/** A light tick on a press of the row, before it is known whether it becomes a drag. */
const TICK_SOUND = {
  muffle: 0.3,
  durationMs: 10,
  gain: 0.15,
  playbackRate: 1.48,
} as const;

// ── Component ─────────────────────────────

export function StoriesSlider({
  items = SAMPLE_TRIPS,
  value,
  defaultValue = 0,
  onValueChange,
  open = true,
  onClose,
  from,
  onSettle,
  stories = true,
  parallax = true,
  storyMs = STORY_MS,
  content = true,
  buttonLabel = "Select",
  onSelect,
  radius,
  gap,
  sound = true,
  ref,
  className,
  style,
  ...rest
}: StoriesSliderProps) {
  const reducedMotion = useReducedMotion();
  // Your sound here: each `useSound` plays what lib/use-sound's `YOUR_SOUND` does.
  const playClose = useSound("tap-cancel", CLOSE_SOUND);
  const playTick = useSound("switch", TICK_SOUND);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const rootRefs = useMergedRef(rootRef, ref);
  const trackRef = useRef<HTMLDivElement | null>(null);
  const closeRef = useRef<HTMLButtonElement | null>(null);
  const flash = usePressFlash(closeRef);
  const accents = useImageAccents(items);
  // The colour of the story photo each card shows now, by card id; none on its own first photo.
  const [storyAccents, setStoryAccents] = useState<
    Readonly<Record<string, string | undefined>>
  >({});
  const [rawIndex, setIndex] = useControllable({
    value,
    defaultValue,
    onChange: onValueChange,
  });
  const index = clamp(Math.floor(rawIndex), 0, Math.max(items.length - 1, 0));

  // `data-open` is set by the hook, not rendered: it first writes where `from` stands, so the row
  // unfolds from (and folds into) that element as it is right now.
  useUnfoldFrom({ prefix: PREFIX, opener: rootRef, focusTarget: trackRef, from, open });

  const pan = useRowPan({
    open,
    count: items.length,
    index,
    onIndexChange: setIndex,
    root: rootRef,
    slotSelector: ".stories-slider__slot",
    gapVar: "--stories-slider-gap",
    shrinkVar: "--stories-slider-shrink",
    posVar: "--stories-slider-pos",
    durationVar: "--stories-slider-duration",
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
  const rootStyle: CSSVariables = {
    ...style,
    ...(radius === undefined ? {} : { "--stories-slider-radius": `${String(radius)}px` }),
    ...(gap === undefined ? {} : { "--stories-slider-gap": `${String(gap)}px` }),
    // No trail, so no bleed either: the photo is exactly its card's size.
    ...(parallax ? {} : { "--stories-slider-parallax": "0px" }),
  };

  return (
    <div
      {...rest}
      ref={rootRefs}
      className={className ? `stories-slider ${className}` : "stories-slider"}
      style={rootStyle}
      data-open={openAtFirst ? "" : undefined}
      data-morphing={pan.morphing ? "" : undefined}
      data-folding={pan.morphing && !open ? "" : undefined}
      data-away={
        pan.morphing && !open && pan.pos.get() > AWAY_FROM_FIRST ? "" : undefined
      }
      data-actions={content ? "" : undefined}
      data-closable={onClose ? "" : undefined}
    >
      <div
        ref={trackRef}
        className="stories-slider__track"
        // A toolbar, not a listbox: the cards hold buttons. One tab stop, arrows move through cards.
        role="toolbar"
        aria-orientation="horizontal"
        aria-label={current ? current.title : "Cards"}
        tabIndex={0}
        {...(open ? pan.bind : {})}
      >
        <span className="stories-slider__status" aria-live="polite">
          {current
            ? `${String(index + 1)} of ${String(items.length)}: ${current.title}`
            : ""}
        </span>
        {items.map((item, position) => {
          const slotStyle: CSSVariables = { "--stories-slider-i": position };
          return (
            <div
              key={item.id}
              className="stories-slider__slot"
              style={slotStyle}
              role="presentation"
              data-cover={position === 0 ? "" : undefined}
              data-current={position === index ? "" : undefined}
              // Only the card in focus is reachable; a press on another still lands on the track.
              inert={!open || position !== index}
            >
              <div
                className="stories-slider__card"
                role="group"
                aria-roledescription="slide"
                aria-label={`${String(position + 1)} of ${String(items.length)}`}
                style={{
                  ...faceStyle(PREFIX, item, accents),
                  ...storyAccentStyle(storyAccents[item.id]),
                }}
              >
                <CardContent
                  prefix={PREFIX}
                  face={item}
                  text={content}
                  action={
                    content ? (
                      <button
                        type="button"
                        className="stories-slider__action"
                        onPointerDown={(event) => {
                          event.stopPropagation();
                        }}
                        onClick={() => {
                          onSelect?.(position);
                        }}
                      >
                        {buttonLabel}
                      </button>
                    ) : null
                  }
                />
                <span className="stories-slider__edge" aria-hidden="true" />
                {onClose ? (
                  // A cross in every card's corner, in line with its segments; only the middle
                  // card's can be pressed (the others are inert), and Escape squeezes that one.
                  <button
                    ref={position === index ? closeRef : undefined}
                    type="button"
                    className="stories-slider__close"
                    aria-label="Close"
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
                    <svg viewBox="0 0 10 10" aria-hidden="true">
                      <path d="M1 1l8 8m0-8l-8 8" />
                    </svg>
                  </button>
                ) : null}
                {stories && item.image ? (
                  <CardStories
                    prefix={PREFIX}
                    photos={[item.image, ...(item.stories ?? [])]}
                    durationMs={storyMs}
                    plays={open && !pan.morphing && position === index}
                    rests={open ? position !== index : position === 0 || !pan.morphing}
                    onAccent={(accent) => {
                      setStoryAccents((all) =>
                        all[item.id] === accent ? all : { ...all, [item.id]: accent },
                      );
                    }}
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

// ── Internals ─────────────────────────────

/** The colour of the story photo a card shows now, for the ground under its text (stories-slider.css). */
function storyAccentStyle(accent: string | undefined): CSSVariables {
  return accent ? { "--stories-slider-story-accent": accent } : {};
}

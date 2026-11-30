/**
 * cardStories: a photo card that plays its photos in turn, like stories. Segments along the top
 * fill as each photo shows; when one fills, the next photo crosses in (a fade with a slight
 * sideways drift), and after the last it starts over. A tap on the card's left edge goes back,
 * on its right edge goes on, with a brief glow at that edge; holding a finger down pauses. Only a
 * card that `plays` runs; any other rests on its first photo. With reduced motion nothing moves
 * on by itself: the segment of the photo shown stands full (`data-still`) and a tap still turns
 * it. Each block passes its own class prefix and styles the parts: `__story`, `__segments`,
 * `__segment`, `__segment-fill`, `__story-edge` (`data-side`), `__story-glow`.
 * Docs: https://airflib.com/docs/lib#card-stories
 */
"use client";

import { type MouseEvent, type PointerEvent, useState } from "react";

import { cssUrl } from "./css-variables";
import { useReducedMotion } from "./use-reduced-motion";

/** Long enough to look at a photo and read its place's name. */
export const STORY_MS = 4000;
/** A press shorter than this is a tap; longer, it was a pause. */
const TAP_MS = 200;
/** Moving further than this, the finger was dragging the row, not tapping the card. */
const TAP_MOVE_PX = 6;

interface CardStoriesProps {
  prefix: string;
  /** The photos in turn, the card's own first. */
  photos: readonly string[];
  /** This card runs its stories now. Not playing, it holds where it is. */
  plays: boolean;
  /** This card goes back to its first photo (it left the middle, or folds into where it opened from). */
  rests: boolean;
  /** How long each photo shows, in ms. */
  durationMs: number;
}

/** The photos over the card's own, the segments along its top and the two tap edges: in the card, after its content. */
export function CardStories({
  prefix,
  photos,
  plays,
  rests,
  durationMs,
}: CardStoriesProps) {
  const still = useReducedMotion();
  const [shown, setShown] = useState(0);
  const [paused, setPaused] = useState(false);
  // The edge that glows, and a count so a second tap on the same edge glows again.
  const [glow, setGlow] = useState<{ side: "back" | "on"; count: number } | null>(null);
  const [rested, setRested] = useState(rests);
  // Each rest starts a new round, so the segments fill from empty even when it was on its first photo.
  const [round, setRound] = useState(0);
  // A card set to rest goes back to its first photo (crossing to it), ready for its turn.
  if (rested !== rests) {
    setRested(rests);
    if (rests) {
      setShown(0);
      setRound(round + 1);
      setPaused(false);
    }
  }
  const count = photos.length;
  const step = (by: 1 | -1) => {
    setShown((current) => (current + by + count) % count);
  };
  const go = (side: "back" | "on") => {
    step(side === "on" ? 1 : -1);
    setGlow((current) => ({ side, count: (current?.count ?? 0) + 1 }));
  };

  // A press on an edge pauses at once; its release decides. The release is heard on the window: the
  // row the card sits in may capture the pointer for a swipe, and then the edge never hears it.
  const edge = (side: "back" | "on") => ({
    className: `${prefix}__story-edge`,
    "data-side": side,
    onPointerDown: (down: PointerEvent) => {
      const startedAt = performance.now();
      const startX = down.clientX;
      setPaused(true);
      const release = (up: globalThis.PointerEvent) => {
        window.removeEventListener("pointerup", release);
        window.removeEventListener("pointercancel", release);
        setPaused(false);
        const tap =
          up.type === "pointerup" &&
          performance.now() - startedAt < TAP_MS &&
          Math.abs(up.clientX - startX) < TAP_MOVE_PX;
        if (tap) go(side);
      };
      window.addEventListener("pointerup", release);
      window.addEventListener("pointercancel", release);
    },
    // Only a click with no pointer press before it (a scripted demo, detail 0) goes on or back here;
    // a pointer's own click was decided on its release. Safari sends that click to the edge under
    // the finger even after a swipe of the row, which would turn the photo as the row settles.
    onClick: (click: MouseEvent) => {
      if (click.detail !== 0) return;
      go(side);
    },
  });

  if (count < 2) return null;
  return (
    <>
      {photos.map((photo, position) => (
        <div
          key={photo}
          className={`${prefix}__story`}
          data-at={position === shown ? "now" : position < shown ? "before" : "after"}
          // A plain url, not a custom property: see the photo in lib/card-face.
          style={{ backgroundImage: cssUrl(photo) }}
          aria-hidden="true"
        />
      ))}
      <div className={`${prefix}__segments`} aria-hidden="true">
        {photos.map((photo, position) => (
          <span
            key={photo}
            className={`${prefix}__segment`}
            data-state={position < shown ? "done" : position === shown ? "now" : "next"}
          >
            {position === shown && !still ? (
              // Keyed by round and photo: each turn fills from empty, and its end moves the stories on.
              // Not playing, it holds where it got to, so nothing jumps while the card moves away.
              <span
                key={`${String(round)}:${String(shown)}`}
                className={`${prefix}__segment-fill`}
                data-paused={paused || !plays ? "" : undefined}
                style={{ animationDuration: `${String(durationMs)}ms` }}
                onAnimationEnd={() => {
                  step(1);
                }}
              />
            ) : (
              <span
                className={`${prefix}__segment-fill`}
                data-still={position === shown ? "" : undefined}
              />
            )}
          </span>
        ))}
      </div>
      {plays ? (
        <>
          <span {...edge("back")} aria-hidden="true" />
          <span {...edge("on")} aria-hidden="true" />
          {glow ? (
            <span
              key={glow.count}
              className={`${prefix}__story-glow`}
              data-side={glow.side}
              aria-hidden="true"
            />
          ) : null}
        </>
      ) : null}
    </>
  );
}

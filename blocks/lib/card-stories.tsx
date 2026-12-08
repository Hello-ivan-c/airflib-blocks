/**
 * cardStories: a photo card that plays its photos in turn, like stories. Segments along the top
 * fill as each photo shows; when one fills, the next photo crosses in (a fade with a slight
 * sideways drift), and after the last it starts over. A tap on the card's left edge goes back, on
 * its right edge goes on, with a brief glow at that edge; holding a finger down pauses. Only a
 * card that `plays` runs; any other rests on its first photo.
 *
 * Turned by a tap, the segments wind to their new places as one bar while the photo changes
 * (lib/story-wind), never jump there. Each edge holds the photo a tap there turns to
 * (`__story-peek`, laid where that photo will lie), for the block to show a sliver of at the
 * card's side: a look at what lies that way. A tap opens that sliver into the whole photo
 * (`data-opening` on a peek of it), and the photos beneath change only once it covers them
 * (`data-curtain`), so the turn is one movement.
 *
 * `onAccent` tells the block the colour of the photo now shown, so what it colours from the
 * card's picture (the ground under its text) follows the stories. With reduced motion nothing
 * moves on by itself: the segment of the photo shown stands full (`data-still`), and a tap still
 * turns it, with no wind and no opening.
 *
 * Each block passes its own class prefix, styles the parts (`__story`, `__segments`, `__segment`,
 * `__segment-fill`, `__story-edge` with `data-side`, `__story-peek`, `__story-glow`) and says how
 * long a photo's change takes in `--<prefix>-story-change`.
 * Docs: https://airflib.com/docs/lib#card-stories
 */
"use client";

import {
  type MouseEvent,
  type PointerEvent,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";

import { cssTime } from "./css-time";
import { cssUrl } from "./css-variables";
import { type StoryWind, storyWind, windKeyframes } from "./story-wind";
import { useImageAccents } from "./use-image-accent";
import { useReducedMotion } from "./use-reduced-motion";
import { useStableCallback } from "./use-stable-callback";

// ── Constants ─────────────────────────────

/** Long enough to look at a photo and read its place's name. */
export const STORY_MS = 4000;
/** A press shorter than this is a tap; longer, it was a pause. */
const TAP_MS = 200;
/** Moving further than this, the finger was dragging the row, not tapping the card. */
const TAP_MOVE_PX = 6;
/** The card's two tap edges, in the order they lie: the left one goes back, the right one on. */
const SIDES = ["back", "on"] as const;

// ── Types ─────────────────────────────────

type StorySide = (typeof SIDES)[number];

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
  /**
   * The colour sampled from the photo now shown, as it changes; `undefined` on the card's own
   * first photo (the card's accent is that one's) and until a photo has been sampled.
   */
  onAccent?: (accent: string | undefined) => void;
}

// ── Component ─────────────────────────────

/** The photos over the card's own, the segments along its top and the two tap edges: in the card, after its content. */
export function CardStories({
  prefix,
  photos,
  plays,
  rests,
  durationMs,
  onAccent,
}: CardStoriesProps) {
  const still = useReducedMotion();
  const [shown, setShown] = useState(0);
  const [paused, setPaused] = useState(false);
  // The edge that glows, and a count so a second tap on the same edge glows again.
  const [glow, setGlow] = useState<{ side: StorySide; count: number } | null>(null);
  // The photo a tap just turned to, opening from its edge over the card; the count tells one
  // opening from the next.
  const [curtain, setCurtain] = useState<{
    side: StorySide;
    photo: string;
    count: number;
  } | null>(null);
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
      setCurtain(null);
    }
  }
  const count = photos.length;

  // Sampled from the card's first turn on: a card that never plays fetches nothing.
  const [played, setPlayed] = useState(plays);
  if (plays && !played) setPlayed(true);
  const accents = useImageAccents(
    played ? photos.map((photo) => ({ id: photo, image: photo })) : [],
  );
  const shownPhoto = shown === 0 ? undefined : photos[shown];
  const shownAccent = shownPhoto === undefined ? undefined : accents[shownPhoto];
  const reportAccent = useStableCallback((accent: string | undefined) => {
    onAccent?.(accent);
  });
  useEffect(() => {
    reportAccent(shownAccent);
  }, [shownAccent, reportAccent]);

  const segments = useRef<HTMLDivElement>(null);
  // The turn just made, for the segments to wind through (lib/story-wind).
  const [wind, setWind] = useState<StoryWind | null>(null);
  const step = (by: 1 | -1) => {
    const next = (shown + by + count) % count;
    // Measured before the stories turn: the wind starts from where the segment had got to.
    const full = drawnFull(segments.current?.children[shown]);
    setWind(storyWind(shown, full, next, count));
    setShown(next);
  };
  // The segments wind as one bar, in the time the block gives a photo's change. Each fill's
  // resting look is already the new one underneath.
  useLayoutEffect(() => {
    const bar = segments.current;
    if (!wind || !bar || still) return;
    const duration = cssTime(bar, `--${prefix}-story-change`);
    Array.from(bar.children).forEach((segment, position) => {
      const fill = segment.firstElementChild;
      const frames = windKeyframes(wind, position);
      if (frames && typeof fill?.animate === "function") fill.animate(frames, duration);
    });
  }, [wind, still, prefix]);

  /** The photo a tap on this edge turns to. */
  const beyond = (side: StorySide) =>
    photos[(shown + (side === "on" ? 1 : count - 1)) % count];
  const go = (side: StorySide) => {
    const photo = beyond(side);
    // With reduced motion nothing sweeps: the photo fades in where it stands.
    setCurtain((current) =>
      photo === undefined || still
        ? null
        : { side, photo, count: (current?.count ?? 0) + 1 },
    );
    step(side === "on" ? 1 : -1);
    setGlow((current) => ({ side, count: (current?.count ?? 0) + 1 }));
  };
  /** What an edge holds: the photo beyond it, or the one a tap there is opening over the card. */
  const peek = (side: StorySide) => {
    const photo = beyond(side);
    if (curtain?.side === side) {
      // The next photo's peek waits until this one has opened: under it, out of sight, it would
      // stand there already open once the opening has gone.
      return (
        <span
          key={`opening-${String(curtain.count)}`}
          className={`${prefix}__story-peek`}
          data-opening=""
          style={{ backgroundImage: cssUrl(curtain.photo) }}
          onAnimationEnd={() => {
            setCurtain(null);
          }}
        />
      );
    }
    if (photo === undefined) return null;
    return (
      // Keyed by its photo, so after a turn the next one comes in anew.
      <span
        key={photo}
        className={`${prefix}__story-peek`}
        // A plain url, not a custom property: see the photo in lib/card-face.
        style={{ backgroundImage: cssUrl(photo) }}
      />
    );
  };

  // A press on an edge pauses at once; its release decides. The release is heard on the window: the
  // row the card sits in may capture the pointer for a swipe, and then the edge never hears it.
  const press = (side: StorySide, down: PointerEvent) => {
    const startedAt = down.timeStamp;
    const startX = down.clientX;
    setPaused(true);
    const release = (up: globalThis.PointerEvent) => {
      window.removeEventListener("pointerup", release);
      window.removeEventListener("pointercancel", release);
      setPaused(false);
      const tap =
        up.type === "pointerup" &&
        up.timeStamp - startedAt < TAP_MS &&
        Math.abs(up.clientX - startX) < TAP_MOVE_PX;
      if (tap) go(side);
    };
    window.addEventListener("pointerup", release);
    window.addEventListener("pointercancel", release);
  };
  // Only a click with no pointer press before it (a scripted demo, detail 0) goes on or back here;
  // a pointer's own click was decided on its release. Safari sends that click to the edge under
  // the finger even after a swipe of the row, which would turn the photo as the row settles.
  const click = (side: StorySide, event: MouseEvent) => {
    if (event.detail === 0) go(side);
  };

  if (count < 2) return null;
  return (
    <>
      {photos.map((photo, position) => (
        <div
          key={photo}
          className={`${prefix}__story`}
          data-at={position === shown ? "now" : position < shown ? "before" : "after"}
          data-curtain={curtain ? "" : undefined}
          // A plain url, not a custom property: see the photo in lib/card-face.
          style={{ backgroundImage: cssUrl(photo) }}
          aria-hidden="true"
        />
      ))}
      <div ref={segments} className={`${prefix}__segments`} aria-hidden="true">
        {photos.map((photo, position) => (
          <span
            key={photo}
            className={`${prefix}__segment`}
            data-state={position < shown ? "done" : position === shown ? "now" : "next"}
          >
            {/* One fill a segment, kept through every turn, so a tap winds it to its new place
                instead of redrawing it there. Keyed by round: a card back from rest fills from
                empty. The fill of the photo shown runs for its time and its end moves the stories
                on; not playing, it holds where it got to. */}
            <span
              key={round}
              className={`${prefix}__segment-fill`}
              data-still={position === shown && still ? "" : undefined}
              data-paused={position === shown && (paused || !plays) ? "" : undefined}
              style={
                position === shown && !still
                  ? { animationDuration: `${String(durationMs)}ms` }
                  : undefined
              }
              onAnimationEnd={
                position === shown
                  ? () => {
                      step(1);
                    }
                  : undefined
              }
            />
          </span>
        ))}
      </div>
      {plays ? (
        <>
          {SIDES.map((side) => (
            <span
              key={side}
              className={`${prefix}__story-edge`}
              data-side={side}
              aria-hidden="true"
              onPointerDown={(down) => {
                press(side, down);
              }}
              onClick={(event) => {
                click(side, event);
              }}
            >
              {peek(side)}
            </span>
          ))}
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

// ── Internals ─────────────────────────────

/** How full a segment's fill is drawn right now, 0–1; full where that cannot be measured. */
function drawnFull(segment: Element | undefined): number {
  const fill = segment?.firstElementChild;
  if (!fill || typeof DOMMatrix !== "function") return 1;
  return new DOMMatrix(getComputedStyle(fill).transform).a;
}

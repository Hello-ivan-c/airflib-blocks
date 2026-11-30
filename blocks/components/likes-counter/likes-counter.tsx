/**
 * Likes counter: a heart and a count that rolls like an odometer, place by place.
 * Tap to like: 999 carries into 1,000; tap again and it rolls back the way it came.
 * Docs: https://airflib.com/components/likes-counter
 */
"use client";

import { useMemo, useRef } from "react";

import type { CSSVariables } from "../../lib/css-variables";
import { RollingNumber, useNumberRoll } from "../../lib/rolling-number";
import { useControllable } from "../../lib/use-controllable";
import { usePressSpring } from "../../lib/use-press-spring";
import { playPressSound, useSound } from "../../lib/use-sound";
import type { LikesCounterProps } from "./likes-counter.types";
import "./likes-counter.css";

// ── Constants ─────────────────────────────

const COUNT_DEFAULT = 999;
/** The last place has landed by then, and what left has folded away. */
const ROLL_SETTLES_MS = 720;
/** How hard a like throws the heart up, in scale per second; taking one back, far softer. */
const LIKE_LIFT = 2.5;
const UNLIKE_LIFT = 0.8;
const LIKE_SOUND = { muffle: 0.1, durationMs: 18, gain: 0.82 } as const;
const UNLIKE_SOUND = { cancel: 0.48, durationMs: 11, gain: 0.7 } as const;
const HEART =
  "M12 19.5s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 6.6a4.3 4.3 0 0 1 7.5 2.7c0 5.6-7.5 10.2-7.5 10.2Z";

// ── Component ─────────────────────────────

export function LikesCounter({
  count: countProp,
  defaultCount = COUNT_DEFAULT,
  onCountChange,
  liked: likedProp,
  defaultLiked = false,
  onLikedChange,
  compact = false,
  locale = "en",
  label = "Like",
  size,
  sound = true,
  className,
  style,
  onClick,
  onPointerDown,
  onPointerCancel,
  onPointerLeave,
  ...rest
}: LikesCounterProps) {
  // Changes are reported by hand: taking back a like the server refused is not a new like.
  const [liked, setLiked] = useControllable({
    value: likedProp,
    defaultValue: defaultLiked,
  });
  const [rawCount, setCount] = useControllable({
    value: countProp,
    defaultValue: defaultCount,
  });
  const count = Math.max(0, Math.floor(rawCount));
  // Your sound here: each `useSound` plays what lib/use-sound's `YOUR_SOUND` does.
  const playLike = useSound("tap", LIKE_SOUND);
  const playUnlike = useSound("tap-cancel", UNLIKE_SOUND);
  const formatter = useMemo(
    () =>
      new Intl.NumberFormat(locale, {
        numberingSystem: "latn",
        notation: compact ? "compact" : "standard",
        maximumFractionDigits: compact ? 1 : 0,
      }),
    [locale, compact],
  );
  const text = formatter.format(count);
  // The drums turn in the render the number changes in, so no frame shows it half changed.
  const number = useNumberRoll(count, text, ROLL_SETTLES_MS);
  const { turn, rolling } = number;
  const heartRef = useRef<SVGSVGElement>(null);
  const heart = usePressSpring(heartRef);
  const lastTap = useRef(0);
  /** What the server last took, while taps wait on it: a refusal goes back to that. */
  const saved = useRef<{ liked: boolean; count: number } | null>(null);
  const play = liked ? playUnlike : playLike;

  const toggle = () => {
    const next = !liked;
    const nextCount = Math.max(0, count + (next ? 1 : -1));
    const tap = ++lastTap.current;
    heart.release(next ? LIKE_LIFT : UNLIKE_LIFT);
    setLiked(next);
    setCount(nextCount);
    onCountChange?.(nextCount);
    const answer = onLikedChange?.(next);
    if (!(answer instanceof Promise)) {
      saved.current = null;
      return;
    }
    saved.current ??= { liked, count };
    answer.then(
      () => {
        // The newest tap settles it; an older one only moves what a refusal goes back to.
        if (lastTap.current === tap) saved.current = null;
        else if (saved.current) saved.current = { liked: next, count: nextCount };
      },
      () => {
        // A newer tap has its own answer to wait for.
        if (lastTap.current !== tap || !saved.current) return;
        setLiked(saved.current.liked);
        setCount(saved.current.count);
        saved.current = null;
      },
    );
  };

  const rootStyle: CSSVariables = {
    ...style,
    ...(size === undefined ? {} : { "--likes-counter-size": `${String(size)}px` }),
  };

  return (
    <button
      type="button"
      {...rest}
      className={className ? `likes-counter ${className}` : "likes-counter"}
      style={rootStyle}
      aria-pressed={liked}
      data-turn={rolling ? (turn % 2 === 0 ? "even" : "odd") : undefined}
      onPointerDown={(event) => {
        onPointerDown?.(event);
        if (event.button === 0) heart.press();
        if (sound) playPressSound(play, event);
      }}
      onPointerCancel={(event) => {
        onPointerCancel?.(event);
        heart.release(0);
      }}
      onPointerLeave={(event) => {
        onPointerLeave?.(event);
        heart.release(0);
      }}
      onClick={(event) => {
        onClick?.(event);
        if (event.defaultPrevented) {
          heart.release(0);
          return;
        }
        if (sound) playPressSound(play, event);
        toggle();
      }}
    >
      <svg
        ref={heartRef}
        className="likes-counter__heart"
        viewBox="0 0 24 24"
        aria-hidden="true"
      >
        <path d={HEART} />
      </svg>
      <span className="likes-counter__label">{`${label}, ${text}`}</span>
      <span className="likes-counter__count" aria-hidden="true">
        <RollingNumber prefix="likes-counter" state={number} />
      </span>
    </button>
  );
}

/**
 * Word reel: one big word on a drum. Press it and it spins, press again and again and it spins
 * faster, as if turned by hand; then it slows down and lands on a word. Roll it from outside (`rolling`) and hand it the word to land on (`result`).
 * Docs: https://airflib.com/components/word-reel
 */
"use client";

import { type ComponentPropsWithRef, useRef, useState } from "react";

import type { BlockStyle, CSSVariables } from "../../lib/css-variables";
import { SAMPLE_PLACE_NAMES } from "../../lib/sample-places";
import { useControllable } from "../../lib/use-controllable";
import { useReducedMotion } from "../../lib/use-reduced-motion";
import { useReelSpin } from "../../lib/use-reel-spin";
import { playPressSound, useSound } from "../../lib/use-sound";
import "./word-reel.css";

// ── Constants ─────────────────────────────

const PREFIX = "word-reel";
const DEFAULT_SPIN_MS = 1400;
/** Each word that passes ticks like the site's scrubbers: the same quiet clock-like scrub, mid pitch. */
const TICK_SOUND = { fill: 0.5 } as const;
const PRESS_SOUND = { muffle: 0.08, durationMs: 18, gain: 0.72 } as const;

// ── Types ─────────────────────────────────

/** `down`: words travel from the top to the bottom, like a drum turning towards you. `up`: the other way. */
export type WordReelDirection = "up" | "down";

export interface WordReelProps extends ComponentPropsWithRef<"div"> {
  /** Inline style; its CSS tokens go in as they are, with no cast. @default undefined */
  style?: BlockStyle;
  /** Words the reel cycles through. @default eleven sample city names */
  items?: readonly string[];
  /** Controlled: spinning, or at rest. @default undefined (uncontrolled) */
  rolling?: boolean;
  /** Uncontrolled start. @default false */
  defaultRolling?: boolean;
  /** Fired on the press that starts it (true) and once it has landed (false). */
  onRollingChange?: (rolling: boolean) => void;
  /** The word to land on. `null` keeps it spinning until your app knows it. @default a random word, never the one on show */
  result?: string | null;
  /** Spins this long after the last press, then lands in 1.8 s, however many words there are. @default 1400 */
  spinMs?: number;
  /** Fired with the word it landed on. */
  onLand?: (item: string) => void;
  /** Which way the words travel. @default "down" */
  direction?: WordReelDirection;
  /** What screen readers call the reel, which is itself the button. @default "Spin" */
  pressLabel?: string;
  /** What screen readers hear while it rolls; the word it lands on follows. @default "Picking…" */
  rollingLabel?: string;
  /** Only the rolling word, no press and no big type: for sitting inside another field. @default false */
  bare?: boolean;
  /** Your own sound (`lib/use-sound`, silent as shipped) on press and for each word that passes. @default true */
  sound?: boolean;
}

// ── Component ─────────────────────────────

export function WordReel({
  items = SAMPLE_PLACE_NAMES,
  rolling: rollingProp,
  defaultRolling = false,
  onRollingChange,
  result,
  spinMs = DEFAULT_SPIN_MS,
  onLand,
  direction = "down",
  pressLabel = "Spin",
  rollingLabel = "Picking…",
  bare = false,
  sound = true,
  className,
  style,
  ...rest
}: WordReelProps) {
  const [rolling, setRolling] = useControllable({
    value: rollingProp,
    defaultValue: defaultRolling,
    onChange: onRollingChange,
  });
  const [landed, setLanded] = useState<string | null>(null);
  const [pushes, setPushes] = useState(0);
  const reelRef = useRef<HTMLSpanElement>(null);
  const reduced = useReducedMotion();
  // Your sound here: each `useSound` plays what lib/use-sound's `YOUR_SOUND` does.
  const playTick = useSound("scrub", TICK_SOUND);
  const playPress = useSound("tap", PRESS_SOUND);
  const words = useReelSpin({
    reelRef,
    prefix: PREFIX,
    rolling,
    pushes,
    items,
    spinMs,
    result,
    reducedMotion: reduced,
    onTick: () => {
      if (sound) playTick();
    },
    onLand: (item) => {
      setLanded(item);
      onLand?.(item);
      setRolling(false);
    },
  });

  const state = rolling ? "rolling" : landed === null ? "idle" : "landed";
  // Travelling down, the column runs backwards and moves the other way; the first word opens and closes it either way.
  const column =
    direction === "down" ? [words[0], ...[...words].reverse()] : [...words, words[0]];
  const rootStyle: CSSVariables = {
    ...style,
    [`--${PREFIX}-count`]: String(words.length),
  };

  const reel = (
    <span className={`${PREFIX}__window`} aria-hidden="true">
      <span ref={reelRef} className={`${PREFIX}__reel`}>
        {column.map((item, index) => (
          <span key={index} className={`${PREFIX}__item`}>
            {item}
          </span>
        ))}
      </span>
    </span>
  );

  return (
    <div
      {...rest}
      className={className ? `${PREFIX} ${className}` : PREFIX}
      style={rootStyle}
      data-state={state}
      data-direction={direction}
      data-bare={bare ? "" : undefined}
    >
      {bare ? (
        reel
      ) : (
        <button
          type="button"
          className={`${PREFIX}__press`}
          aria-label={pressLabel}
          onPointerDown={(event) => {
            if (sound) playPressSound(playPress, event);
          }}
          onClick={(event) => {
            if (sound) playPressSound(playPress, event);
            setPushes((count) => count + 1);
            if (!rolling) setRolling(true);
          }}
        >
          {reel}
        </button>
      )}
      <span className={`${PREFIX}__status`} role="status">
        {state === "rolling" ? rollingLabel : (landed ?? "")}
      </span>
    </div>
  );
}

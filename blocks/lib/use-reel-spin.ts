/**
 * useReelSpin: the motion of a word reel, as of a drum turned by hand. While `rolling`, it picks up
 * speed and spins; each push (`pushes`) gives it a little more, which friction takes back. `spinMs`
 * after the last push it eases out onto the word to land on, from exactly the speed it had, and
 * always takes the same time to: a roll never lasts longer for a longer list. The word landed on is
 * put into the column where the reel will stop, out of sight, and a short list goes round the drum
 * as often as that takes; the words returned are that column. It writes one property on the reel,
 * `--<prefix>-offset`, counted in words; React renders only when rolling starts and stops, it is
 * pushed, or it takes aim.
 * Docs: https://airflib.com/docs/lib#use-reel-spin
 */
"use client";

import { type RefObject, useEffect, useLayoutEffect, useRef, useState } from "react";

// ── Constants ─────────────────────────────

/** Reel speed while spinning, in words per second. */
const ITEMS_PER_SECOND = 9;
/** What a push adds, and the most pushes add up to: faster, the words would seem to run backwards. */
const PUSH_SPEED = 3.5;
const PUSHED_MOST = 11;
/** How long the reel takes to pick up speed, and friction to take a push back, in seconds. */
const PICK_UP_S = 0.07;
const FRICTION_S = 1.2;
/** It starts to land only once turning at this share of its speed. */
const UP_TO_SPEED = 0.9;
/** A frame longer than this (a background tab) counts as this long. */
const SLOWEST_FPS = 15;
const MAX_STEP_S = 1 / SLOWEST_FPS;
/** A landing takes this long, whatever the list and the speed, over at least this many words. */
const LAND_S = 1.8;
const LAND_MIN_ITEMS = 3;
/** A landing's curve, near a cubic: it starts this many times as fast as it goes on average. */
const LAND_EASE = 3;
/** The drum holds at least this many words, so the stop ahead is never the word on show come round. */
const DRUM_MIN_ITEMS = 24;
/** Words this near the one on show can be seen, or are about to be: their text is never changed. */
const IN_SIGHT_ITEMS = 2;
const MS_PER_SECOND = 1000;

export interface UseReelSpinOptions {
  /** The column of words; `--<prefix>-offset` is written on it. */
  reelRef: RefObject<HTMLElement | null>;
  prefix: string;
  rolling: boolean;
  /** Counts the pushes given by hand: each new one speeds the roll up, even one already landing. */
  pushes?: number;
  items: readonly string[];
  /** Spins at least this long before landing, in ms. */
  spinMs: number;
  /** The word to land on; `null` keeps it spinning; `undefined` lands on any but the one on show. */
  result: string | null | undefined;
  /** No reel: the word simply appears once it is known. */
  reducedMotion: boolean;
  /** A word passed by. */
  onTick: () => void;
  /** It landed on this word. */
  onLand: (item: string) => void;
}

export function useReelSpin({
  reelRef,
  prefix,
  rolling,
  pushes = 0,
  items,
  spinMs,
  result,
  reducedMotion,
  onTick,
  onLand,
}: UseReelSpinOptions): readonly string[] {
  /** Where the reel rests between rolls, so the next roll starts from the word on show. */
  const restRef = useRef(0);
  /** The word on show at rest, in `items`: never the one picked at random next. */
  const shownRef = useRef(0);
  // Latest values for the frame loop, without restarting it on every render.
  const live = useRef({ items, pushes, result, onTick, onLand });
  useLayoutEffect(() => {
    live.current = { items, pushes, result, onTick, onLand };
  });
  // A roll restarts when the words change, not when an equal list arrives as a new array.
  const wordsKey = items.join("\n");
  // A short list goes round it more than once.
  const laps = items.length === 0 ? 0 : Math.ceil(DRUM_MIN_ITEMS / items.length);
  const drum = Array.from({ length: laps }, () => items).flat();
  // Another list starts at its top: the old one's slot may be past this one's end.
  useLayoutEffect(() => {
    restRef.current = 0;
    shownRef.current = 0;
    reelRef.current?.style.setProperty(`--${prefix}-offset`, "0");
  }, [wordsKey, reelRef, prefix]);
  // Words put into the column out of their turn, by slot: only where nobody was looking.
  const [placed, setPlaced] = useState({ key: wordsKey, slots: NONE_PLACED });

  useEffect(() => {
    const reel = reelRef.current;
    const { items: words } = live.current;
    if (!rolling || !reel || words.length === 0) return;
    const count = words.length * laps;
    const startedAt = performance.now();
    let landing: Landing | null = null;
    let position = restRef.current;
    let speed = 0;
    let pushed = 0;
    let seenPushes = live.current.pushes;
    let pushedAt = startedAt;
    let last = startedAt;
    let frame = 0;
    const targetOf = (wanted: string | undefined) => {
      if (wanted !== undefined) return Math.max(0, words.indexOf(wanted));
      const others = Math.max(1, words.length - 1);
      return (shownRef.current + 1 + Math.floor(Math.random() * others)) % words.length;
    };

    const show = (next: number) => {
      if (Math.floor(next) !== Math.floor(position)) live.current.onTick();
      position = next;
      reel.style.setProperty(`--${prefix}-offset`, String(position % count));
    };
    const finish = (index: number, word: number) => {
      restRef.current = index % count;
      shownRef.current = word;
      reel.style.setProperty(`--${prefix}-offset`, String(restRef.current));
      live.current.onLand(words[word] ?? "");
    };
    const aim = ({ to, word }: Landing) => {
      const here = Math.floor(position) % count;
      setPlaced((was) => {
        const slots = new Map<number, string>();
        for (const [slot, text] of was.key === wordsKey ? was.slots : NONE_PLACED) {
          const away = (slot - here + count) % count;
          if (Math.min(away, count - away) <= IN_SIGHT_ITEMS) slots.set(slot, text);
        }
        const stop = to % count;
        if (stop % words.length === word) slots.delete(stop);
        else slots.set(stop, words[word] ?? "");
        return { key: wordsKey, slots };
      });
    };
    const tick = (now: number) => {
      // A frame's time can be stamped before the roll began: never step backwards.
      const dt = Math.min(MAX_STEP_S, Math.max(0, now - last) / MS_PER_SECOND);
      last = now;
      if (live.current.pushes !== seenPushes) {
        seenPushes = live.current.pushes;
        pushed = Math.min(PUSHED_MOST, pushed + PUSH_SPEED);
        pushedAt = now;
        // Caught while it lands: it picks up again from the speed it has.
        if (landing) speed = landingSpeed(landing, now);
        landing = null;
      }
      if (!landing) {
        const full = ITEMS_PER_SECOND + pushed;
        speed = full + (speed - full) * Math.exp(-dt / PICK_UP_S);
        pushed *= Math.exp(-dt / FRICTION_S);
        show(position + speed * dt);
        const wanted = live.current.result;
        const turning = speed >= ITEMS_PER_SECOND * UP_TO_SPEED;
        if (turning && now - pushedAt >= spinMs && wanted !== null) {
          landing = planLanding(position, targetOf(wanted), words.length, now, speed);
          aim(landing);
        }
      } else {
        const progress = Math.min(1, (now - landing.at) / (LAND_S * MS_PER_SECOND));
        show(
          landing.from +
            (landing.to - landing.from) * (1 - (1 - progress) ** landing.ease),
        );
        if (progress === 1) {
          finish(landing.to, landing.word);
          return;
        }
      }
      frame = requestAnimationFrame(tick);
    };

    if (reducedMotion) {
      const timer = window.setInterval(() => {
        const wanted = live.current.result;
        if (performance.now() - startedAt < spinMs || wanted === null) return;
        window.clearInterval(timer);
        const word = targetOf(wanted);
        setPlaced({ key: wordsKey, slots: NONE_PLACED });
        finish(word, word);
      }, MS_PER_SECOND / ITEMS_PER_SECOND);
      return () => {
        window.clearInterval(timer);
      };
    }
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
    };
  }, [reelRef, prefix, rolling, wordsKey, laps, spinMs, reducedMotion]);

  if (placed.key !== wordsKey || placed.slots.size === 0) return drum;
  return drum.map((item, slot) => placed.slots.get(slot) ?? item);
}

// ── Internals ─────────────────────────────

const NONE_PLACED: ReadonlyMap<number, string> = new Map();

interface Landing {
  from: number;
  to: number;
  /** The word landed on: the one at `to`, or the one put there. */
  word: number;
  at: number;
  /** The curve's power: whatever leaves at the speed the reel had and arrives in LAND_S. */
  ease: number;
}

/**
 * A stop as far ahead as slowing down from `speed` takes. Where `target` already stands a word
 * either side of it, that is the stop: the same word never passes twice in a row.
 */
function planLanding(
  from: number,
  target: number,
  count: number,
  at: number,
  speed: number,
): Landing {
  const near = Math.round(from + (speed * LAND_S) / LAND_EASE);
  const base = Math.max(Math.ceil(from) + LAND_MIN_ITEMS, near);
  const to = [base - 1, base + 1].find((stop) => stop % count === target) ?? base;
  return { from, to, word: target, at, ease: (speed * LAND_S) / (to - from) };
}

/** How fast a landing still turns at `now`, in words per second. */
function landingSpeed({ from, to, at, ease }: Landing, now: number): number {
  const left = 1 - Math.min(1, (now - at) / (LAND_S * MS_PER_SECOND));
  return ((ease * (to - from)) / LAND_S) * left ** (ease - 1);
}

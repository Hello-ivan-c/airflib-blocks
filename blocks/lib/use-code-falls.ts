/**
 * useCodeFalls: what falls in a row of code boxes, and when. Characters that arrive together (an
 * autofill, a paste) come in one after another, as a wave; a character the code cannot
 * hold shows where it was typed and slips off; one deleted shrinks and dissolves where it stood; a wrong code, once shaken, loses its characters,
 * which fall out of their boxes before the code is emptied for another try. A hidden code shows
 * a key typed a moment before it turns into a dot; a code that arrives whole, as soon as it lands. The block's CSS draws each fall.
 * Docs: https://airflib.com/docs/lib#use-code-falls
 */
"use client";

import { useEffect, useRef, useState, useLayoutEffect } from "react";

// ── Constants ─────────────────────────────

/** How long a character the code refuses takes to slip off. */
const SLIP_MS = 600;
/** How long a deleted character takes to dissolve (the block's CSS). */
const GONE_MS = 220;
/** A wrong code's characters let go this far into its shake: on its first swing, not after it. */
const DROP_AFTER_MS = 110;
/** And they slip this long, the last one starting latest (the block's CSS: 560ms, 16ms apart). */
const DROP_MS = 680;
/** A hidden character typed shows this long before it turns into a dot... */
const REVEAL_MS = 900;
/** ...or sooner, once the next is typed, but never before it has surfaced (the block's CSS: 200ms). */
const SHOWN_AT_LEAST_MS = 260;
/** Characters arriving together land one after another, this far apart (the block's CSS). */
const ARRIVE_STAGGER_MS = 55;
const ARRIVE_MS = 200;

const NONE_SHOWN: ReadonlySet<number> = new Set();
const NO_ARRIVAL = { from: 0, to: 0 };

export interface CodeGhost {
  char: string;
  box: number;
  /** Counts the slips, so each starts its fall afresh. */
  id: number;
  /** In a hidden code, it still showed as itself when it went (it had not yet turned into a dot). */
  shown: boolean;
}

export interface CodeFalls {
  /** The boxes of the characters that just arrived together, [from, to), until a key is typed. */
  arrival: { from: number; to: number };
  ghost: CodeGhost | null;
  /** A character just deleted, dissolving where it stood. */
  gone: CodeGhost | null;
  /** The characters of a wrong code are falling out. */
  dropping: boolean;
  /** A wrong code is on its way out: shaking, or falling. It takes no keys until it is gone. */
  emptying: boolean;
  /** The boxes whose characters still show as themselves in a hidden code. */
  shown: ReadonlySet<number>;
  /** Tells the code after an edit. */
  noteCode: (previous: string, next: string) => void;
  /** A character the code refused, typed into `box`. */
  slip: (char: string, box: number) => void;
}

export function useCodeFalls({
  shakes,
  filled,
  onDropped,
}: {
  /** Counts the wrong codes. */
  shakes: number;
  /** Whether the boxes hold anything to drop. */
  filled: boolean;
  /** The characters have fallen: empty the code. */
  onDropped: () => void;
}): CodeFalls {
  const [arrival, setArrival] = useState(NO_ARRIVAL);
  const [ghost, setGhost] = useState<CodeGhost | null>(null);
  const [gone, setGone] = useState<CodeGhost | null>(null);
  const [dropping, setDropping] = useState(false);
  const [emptying, setEmptying] = useState(false);
  const [shown, setShown] = useState(NONE_SHOWN);
  // Each shown box: when it was typed, and its own timer to turn into a dot.
  const shownSince = useRef(new Map<number, number>());
  const hideTimers = useRef(new Map<number, number>());
  const timers = useRef(new Set<number>());
  const dropped = useRef(onDropped);
  useEffect(() => {
    dropped.current = onDropped;
  });

  const later = (ms: number, then: () => void) => {
    const timer = window.setTimeout(() => {
      timers.current.delete(timer);
      then();
    }, ms);
    timers.current.add(timer);
  };
  useEffect(() => {
    const pending = timers.current;
    const hiding = hideTimers.current;
    return () => {
      [...pending, ...hiding.values()].forEach((timer) => {
        window.clearTimeout(timer);
      });
    };
  }, []);

  /** Shows `box` as itself from now, and turns it into a dot after `ms`. */
  const show = (box: number, ms: number) => {
    shownSince.current.set(box, performance.now());
    setShown((was) => new Set(was).add(box));
    hideIn(box, ms);
  };
  const hideIn = (box: number, ms: number) => {
    window.clearTimeout(hideTimers.current.get(box));
    const timer = window.setTimeout(() => {
      hideTimers.current.delete(box);
      shownSince.current.delete(box);
      setShown((was) => {
        const next = new Set(was);
        next.delete(box);
        return next;
      });
    }, ms);
    hideTimers.current.set(box, timer);
  };

  // Each wrong code: the shake, then the fall, then an empty code.
  const holds = useRef(filled);
  useLayoutEffect(() => {
    holds.current = filled;
  });
  useEffect(() => {
    if (shakes === 0 || !holds.current) return;
    setEmptying(true);
    later(DROP_AFTER_MS, () => {
      setDropping(true);
      later(DROP_MS, () => {
        setDropping(false);
        setEmptying(false);
        dropped.current();
      });
    });
  }, [shakes]);

  /**
   * A key typed shows a moment, so you see what you pressed. The ones before it go to dots now,
   * each once it has surfaced, so quick typing never cuts a character off mid-way.
   */
  const showTyped = (typed: number) => {
    const now = performance.now();
    shownSince.current.forEach((since, box) => {
      hideIn(box, Math.max(since + SHOWN_AT_LEAST_MS - now, 0));
    });
    show(typed, REVEAL_MS);
  };

  /** Shows a character a moment where it was, then lets it go. */
  const fleeting = (
    set: (update: (was: CodeGhost | null) => CodeGhost | null) => void,
    char: string,
    box: number,
    ms: number,
    shown = true,
  ) => {
    set((was) => {
      const id = (was?.id ?? 0) + 1;
      later(ms, () => {
        set((now) => (now?.id === id ? null : now));
      });
      return { char, box, id, shown };
    });
  };

  return {
    arrival,
    ghost,
    gone,
    dropping,
    emptying,
    shown,
    noteCode: (previous, next) => {
      if (next.length === previous.length - 1) {
        // The one that went is where the two first differ.
        const box = Array.from(next).findIndex((char, at) => char !== previous[at]);
        const at = box === -1 ? next.length : box;
        // It leaves as it was seen: itself if it still showed, else the dot it had become.
        fleeting(setGone, previous[at] ?? "", at, GONE_MS, shown.has(at));
        return;
      }
      if (next.length < previous.length) return;
      if (next.length === previous.length) {
        // One typed over another shows as any typed key does; a pasted replacement does not.
        const changed = Array.from(next).flatMap((char, box) =>
          char === previous[box] ? [] : [box],
        );
        const [only, ...others] = changed;
        if (only !== undefined && others.length === 0) showTyped(only);
        return;
      }
      const together = next.length > previous.length + 1;
      setArrival(together ? { from: previous.length, to: next.length } : NO_ARRIVAL);
      if (together) {
        // A code that arrives whole (an autofill, a paste) was never yours to check: each
        // character turns into a dot as soon as it has landed, one after another.
        for (let box = previous.length; box < next.length; box += 1) {
          show(box, ARRIVE_MS + ARRIVE_STAGGER_MS * (box - previous.length));
        }
        return;
      }
      showTyped(next.length - 1);
    },
    slip: (char, box) => {
      fleeting(setGhost, char, box, SLIP_MS);
    },
  };
}

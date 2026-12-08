/**
 * Input's password, between its dots and its letters: shown or hidden, what was drawn stays a
 * moment longer, laid over the field, and a soft edge crossing from the text's start turns it into
 * the other drawing. Dots are as wide as a letter (input-actions.css), so the two cross in place,
 * without moving.
 * Docs: https://airflib.com/components/input
 */
"use client";

import { type RefObject, useEffect, useLayoutEffect, useRef, useState } from "react";

import { useReducedMotion } from "../../../lib/use-reduced-motion";

// ── Constants ─────────────────────────────

const PREFIX = "input";
/** As long as the edge takes to cross the text (input.css's `--input-reveal-time`). */
const GHOST_MS = 520;
/** What Firefox masks a password with; where the CSS masks, it draws its own disc over each. */
const DOT = "●";

// ── Part ──────────────────────────────────

interface Ghost {
  /** Restarts the fade on every press, however quick. */
  key: number;
  /** The drawing it was: dots when the password has just been shown. */
  masked: boolean;
  text: string;
}

interface InputRevealGhostProps {
  /** Whether the password is shown now. */
  shown: boolean;
  value: string;
  input: RefObject<HTMLInputElement | null>;
}

export function InputRevealGhost({ shown, value, input }: InputRevealGhostProps) {
  const reducedMotion = useReducedMotion();
  const ghostRef = useRef<HTMLSpanElement>(null);
  const [ghost, setGhost] = useState<Ghost | null>(null);
  // The drawing it was, taken as it changes (React's "store what changed" pattern).
  const [wasShown, setWasShown] = useState(shown);
  if (wasShown !== shown) {
    setWasShown(shown);
    setGhost(
      reducedMotion || value === ""
        ? null
        : { key: (ghost?.key ?? 0) + 1, masked: shown, text: value },
    );
  }

  useEffect(() => {
    if (!ghost) return;
    const timer = window.setTimeout(() => {
      setGhost(null);
    }, GHOST_MS);
    return () => {
      window.clearTimeout(timer);
    };
  }, [ghost]);

  // The copy sits where the text does (a long password scrolled in the field), and the edge that
  // crosses both drawings measures itself against the text's width, from the text's start: the
  // field's drawing is told how far it is scrolled, so the edge is in one place on both.
  useLayoutEffect(() => {
    const element = ghostRef.current;
    const slot = element?.closest<HTMLElement>(`.${PREFIX}__slot`);
    if (!element || !slot) return;
    const scrolled = input.current?.scrollLeft ?? 0;
    element.style.translate = `${String(-scrolled)}px 0`;
    slot.style.setProperty(
      `--${PREFIX}-reveal-width`,
      `${String(element.offsetWidth)}px`,
    );
    // How far from its start, either way: `scrollLeft` is negative right to left.
    slot.style.setProperty(
      `--${PREFIX}-reveal-scroll`,
      `${String(Math.abs(scrolled))}px`,
    );
  }, [ghost, input]);

  if (!ghost) return null;
  // Dots, never the letters, even where the CSS cannot mask (the field's own discs where it can).
  const text = ghost.masked ? DOT.repeat(graphemes(ghost.text)) : ghost.text;
  return (
    <span className={`${PREFIX}__ghost-window`} aria-hidden="true">
      <span
        key={ghost.key}
        ref={ghostRef}
        className={`${PREFIX}__ghost`}
        data-masked={ghost.masked ? "" : undefined}
      >
        {text}
      </span>
    </span>
  );
}

/** How many characters a reader sees: one dot each, as the field masks them. */
function graphemes(text: string): number {
  return Array.from(new Intl.Segmenter().segment(text)).length;
}

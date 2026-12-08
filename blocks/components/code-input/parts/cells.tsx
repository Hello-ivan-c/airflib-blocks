/**
 * Code input's boxes: one island per character, what falls into and out of each, and the focus that
 * flows between them. Drawn only: the field over them is what is typed into and read aloud.
 * Docs: https://airflib.com/components/code-input
 */
"use client";

import { type ReactNode, type RefObject, useState } from "react";

import type { CSSVariables } from "../../../lib/css-variables";
import { mergeMs } from "../../../lib/use-code-merge";
import type { CodeFalls } from "../../../lib/use-code-falls";

const PREFIX = "code-input";
/** A falling character leans this many degrees, less by a step for every other box, either way. */
const TILT_DEG = 13;
const TILT_STEP_DEG = 4;
const TILT_KINDS = 3;

export function CodeInputCells({
  code,
  length,
  masked,
  falls,
  shaking,
  shakes,
  activeBox,
  focusShown,
  cellsRef,
  focusRef,
  sheetRef,
  confirmed,
}: {
  code: string;
  length: number;
  masked: boolean;
  falls: CodeFalls;
  shaking: boolean;
  /** Counts the wrong codes: each shakes the row afresh. */
  shakes: number;
  /** The box the next key goes in. */
  activeBox: number;
  /** The boxes have the focus. */
  focusShown: boolean;
  cellsRef: RefObject<HTMLDivElement | null>;
  focusRef: RefObject<HTMLSpanElement | null>;
  /** The fill the boxes run together in. */
  sheetRef: RefObject<HTMLSpanElement | null>;
  /** What a right code shows over the boxes run together, in place of its characters; or null. */
  confirmed: ReactNode;
}) {
  return (
    <div
      ref={cellsRef}
      className={`${PREFIX}__cells`}
      // Each wrong code shakes the row anew: two names, so the next restarts it. The row itself
      // stays, and with it the caret, right where it is.
      data-shake={shaking ? (shakes % 2 === 0 ? "even" : "odd") : undefined}
      data-drop={falls.dropping ? "" : undefined}
      data-merged={confirmed === null ? undefined : ""}
      style={mergeStyle()}
    >
      <span ref={sheetRef} className={`${PREFIX}__sheet`} aria-hidden="true" />
      {Array.from({ length }, (_, index) => {
        const char = code[index];
        const arrived = index >= falls.arrival.from && index < falls.arrival.to;
        const order = arrived ? index - falls.arrival.from : 0;
        const hidden = masked && !falls.shown.has(index);
        const lean: CSSVariables = {
          [`--${PREFIX}-order`]: order,
          [`--${PREFIX}-index`]: index,
          [`--${PREFIX}-tilt`]: tiltOf(index),
        };
        return (
          <span
            key={index}
            aria-hidden="true"
            className={`${PREFIX}__cell`}
            style={lean}
            data-cell=""
            data-filled={char === undefined ? undefined : ""}
            data-active={focusShown && index === activeBox ? "" : undefined}
          >
            {/* Keyed by what they are: a ghost numbered 1 beside the digit "1" would share its key. */}
            {char === undefined ? null : (
              <Char
                key={char}
                char={char}
                motion={arrived ? "arrive" : "type"}
                hidden={hidden}
                masked={masked}
              />
            )}
            {falls.gone?.box === index && char === undefined ? (
              <span key={`gone-${String(falls.gone.id)}`} className={`${PREFIX}__gone`}>
                {masked && !falls.gone.shown ? (
                  <span className={`${PREFIX}__dot`} />
                ) : (
                  falls.gone.char
                )}
              </span>
            ) : null}
            {falls.ghost?.box === index ? (
              <span
                key={`ghost-${String(falls.ghost.id)}`}
                className={`${PREFIX}__ghost`}
              >
                {falls.ghost.char}
              </span>
            ) : null}
          </span>
        );
      })}
      {/* Under the characters: the place the caret, an underscore, is drawn in. */}
      <span
        ref={focusRef}
        aria-hidden="true"
        className={`${PREFIX}__focus`}
        data-shown={focusShown ? "" : undefined}
        // Each refused character shakes the caret's head anew: two names, so a second restarts it.
        data-no={
          falls.ghost === null ? undefined : falls.ghost.id % 2 === 0 ? "even" : "odd"
        }
      />
      {confirmed}
    </div>
  );
}

/**
 * One character in its box. How it came in is kept from the moment it did, so nothing that happens
 * later (a key typed beside it) plays its entrance again.
 */
function Char({
  char,
  motion,
  hidden,
  masked,
}: {
  char: string;
  motion: "arrive" | "type";
  hidden: boolean;
  masked: boolean;
}) {
  const [came] = useState(motion);
  return (
    <span
      className={`${PREFIX}__char`}
      data-motion={came}
      data-hidden={hidden ? "" : undefined}
    >
      <span className={`${PREFIX}__glyph`}>{char}</span>
      {masked ? <span className={`${PREFIX}__dot`} /> : null}
    </span>
  );
}

/** How long the boxes take to run together, for "Confirmed" to come up after. */
function mergeStyle(): CSSVariables {
  return { [`--${PREFIX}-merge`]: `${String(mergeMs())}ms` };
}

/** Neighbours lean opposite ways, by a little more or less. */
function tiltOf(index: number): number {
  const side = index % 2 === 0 ? -1 : 1;
  return side * (TILT_DEG - (index % TILT_KINDS) * TILT_STEP_DEG);
}

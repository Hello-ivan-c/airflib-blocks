/**
 * rollingNote: a line of text that changes like a drum turning: the new words roll in from below
 * as the old ones roll out above. Only a change rolls; the first words simply stand. Each block
 * styles `__note-window` and `__note-line` (`data-roll="in" | "out"`) and passes its own prefix.
 * What follows the words (`tail`) rolls with the line it followed.
 * With `runningDots`, words that end in an ellipsis ("Finding you…") end in three dots of their
 * own instead (`__note-dot`), for the block's CSS to run in while the wait lasts.
 * Docs: https://airflib.com/docs/lib#rolling-note
 */
"use client";

import type { ReactNode } from "react";

import { useLaggedValue } from "./use-lagged-value";

/** How long the old words stay to roll out; the block's CSS rolls in the same time. */
export const ROLLING_NOTE_MS = 320;

/** The ellipsis a waiting line ends in: one character, or three dots. */
const ELLIPSIS = /(?:…|\.{3})$/;
const DOTS = ["1", "2", "3"] as const;

export function RollingNote({
  prefix,
  text,
  runningDots = false,
  tail,
}: {
  prefix: string;
  text: string;
  /** A closing ellipsis is drawn as three dots, to show that the wait goes on. @default false */
  runningDots?: boolean;
  /** Drawn after each line's words, told whether that line is rolling out. @default undefined */
  tail?: (leaving: boolean) => ReactNode;
}) {
  const [previous, rolling] = useLaggedValue(text, ROLLING_NOTE_MS);
  const words = (line: string) =>
    runningDots && ELLIPSIS.test(line) ? (
      <>
        {line.replace(ELLIPSIS, "")}
        {DOTS.map((dot) => (
          <span key={dot} className={`${prefix}__note-dot`} data-dot={dot}>
            .
          </span>
        ))}
      </>
    ) : (
      line
    );
  return (
    <span className={`${prefix}__note-window`}>
      <span
        key={text}
        className={`${prefix}__note-line`}
        data-roll={rolling ? "in" : undefined}
      >
        {words(text)}
        {tail?.(false)}
      </span>
      {rolling ? (
        <span
          key={previous}
          className={`${prefix}__note-line`}
          data-roll="out"
          aria-hidden="true"
        >
          {words(previous)}
          {tail?.(true)}
        </span>
      ) : null}
    </span>
  );
}

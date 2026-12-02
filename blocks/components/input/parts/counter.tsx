/**
 * Input's counter, under a plain-text field with `counter`: how many characters it holds against
 * `maxLength`, each digit a drum that turns (lib/rolling-number). A key that would type past the
 * limit makes the count try to turn on and knock back; switched off, the count fades away at the
 * limit it had. A screen reader hears it in words.
 * Docs: https://airflib.com/components/input
 */
"use client";

import { type RefObject, useEffect, useState } from "react";

import { ROLLING_NOTE_MS } from "../../../lib/rolling-note";
import { RollingNumber, useNumberRoll } from "../../../lib/rolling-number";
import { useLaggedValue } from "../../../lib/use-lagged-value";
import type { InputLabels } from "../input.types";

// ── Constants ─────────────────────────────

const PREFIX = "input-counter";
/** The count's last place has landed by then (input.css: `--input-roll` and its stagger). */
const COUNT_SETTLES_MS = 640;

// ── Part ──────────────────────────────────

interface InputCounterProps {
  /** Describes the input, so it is the counter's own. */
  id: string;
  /** The limit it counts against; `undefined` while switched off. */
  max: number | undefined;
  /** The count, which may run ahead of the text (to nothing as the cross wipes it). */
  length: number;
  input: RefObject<HTMLInputElement | null>;
  text: InputLabels;
}

export function InputCounter({ id, max, length, input, text }: InputCounterProps) {
  const count = useNumberRoll(length, String(length), COUNT_SETTLES_MS);
  const counted = max !== undefined;
  // Switched off, the count stays a moment to fade away, at the limit it had (React's "store what
  // changed" pattern keeps it).
  const [countedBefore] = useLaggedValue(counted, ROLLING_NOTE_MS);
  const [keptMax, setKeptMax] = useState(max);
  if (max !== undefined && max !== keptMax) setKeptMax(max);
  const bumps = useLimitBump(input, max);

  if (!counted && !countedBefore) return null;
  return (
    <span
      id={id}
      className={PREFIX}
      data-leaving={counted ? undefined : ""}
      aria-hidden={counted ? undefined : true}
    >
      <span aria-hidden="true" className={`${PREFIX}__count`}>
        {/* Only the count knocks at the limit; the limit itself stands still. */}
        <span
          key={bumps}
          className={`${PREFIX}__now`}
          data-bump={bumps > 0 ? "" : undefined}
        >
          <RollingNumber prefix={PREFIX} state={count} />
        </span>
        {`/${String(keptMax)}`}
      </span>
      <span className={`${PREFIX}__unseen`}>
        {text.counter
          .replace("{count}", String(length))
          .replace("{max}", String(keptMax))}
      </span>
    </span>
  );
}

// ── Internals ─────────────────────────────

/**
 * How many times typing ran into the field's limit: a character typed (not a paste or a
 * replacement) into a field already at `max`, which the browser refuses. Each one restarts the
 * count's knock-back (its key).
 */
function useLimitBump(
  inputRef: RefObject<HTMLInputElement | null>,
  max: number | undefined,
): number {
  const [bumps, setBumps] = useState(0);
  useEffect(() => {
    const input = inputRef.current;
    if (!input || max === undefined) return undefined;
    const onBeforeInput = (event: InputEvent) => {
      const atLimit =
        input.value.length >= max && input.selectionStart === input.selectionEnd;
      if (atLimit && event.inputType === "insertText") setBumps((count) => count + 1);
    };
    input.addEventListener("beforeinput", onBeforeInput);
    return () => {
      input.removeEventListener("beforeinput", onBeforeInput);
    };
  }, [inputRef, max]);
  return bumps;
}

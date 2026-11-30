/**
 * fieldRoll: a field's text changing like a drum turning, inside the field: the new words come up
 * from below as the old ones leave above, as lib/rolling-note turns a line. For an input, whose
 * text cannot be split: `rollIn` plays the input itself up into place, and `FieldRollOut` lays the
 * old words over it, in the field's own type, leaving above. Each block styles the overlay
 * (`__field-out`, `data-placeholder` when the old words were the field's name).
 * Docs: https://airflib.com/docs/lib#field-roll
 */
"use client";

import { type RefObject, useLayoutEffect, useRef, useState } from "react";

import { ROLLING_NOTE_MS } from "./rolling-note";
import { useReducedMotion } from "./use-reduced-motion";
import { useStableCallback } from "./use-stable-callback";

const ROLL_IN_KEYFRAMES: Keyframe[] = [
  { translate: "0 100%", opacity: 0 },
  { translate: "0 0", opacity: 1 },
];
const ROLL_OUT_KEYFRAMES: Keyframe[] = [
  { translate: "0 0", opacity: 1 },
  { translate: "0 -100%", opacity: 0 },
];
const ROLL_TIMING: KeyframeAnimationOptions = {
  duration: ROLLING_NOTE_MS,
  easing: "cubic-bezier(0.32, 0.72, 0, 1)",
  fill: "both",
};

/** The words rolling out of a field: what it showed, whether that was its name, and which roll. */
export interface FieldRoll {
  text: string;
  placeholder: boolean;
  turn: number;
}

/** One field as the roll sees it, in the order of the rows under `rowsRef`. */
export interface RollingField {
  id: string;
  /** Shown while it is empty, so it is what leaves when a first place arrives. */
  label: string;
  /** What it shows now. */
  text: string;
  /** What it shows, coarsely: a change of this rolls. */
  signature: string;
  /** Changes now are the user's own doing (typing) or already on show: no roll. */
  still: boolean;
}

/**
 * Watches the fields after every render; one whose signature changed while not still rolls: its
 * input (the first in its row) plays up from below, and `rolls` holds the old words for
 * `FieldRollOut`. The first render only records. Reduced motion never rolls.
 */
export function useFieldRolls(
  rowsRef: RefObject<HTMLElement | null>,
  fields: readonly RollingField[],
): {
  rolls: Partial<Record<string, FieldRoll>>;
  endRoll: (id: string, turn: number) => void;
} {
  const [rolls, setRolls] = useState<Partial<Record<string, FieldRoll>>>({});
  const lastRef = useRef<readonly RollingField[] | null>(null);
  const reducedMotion = useReducedMotion();

  useLayoutEffect(() => {
    const last = lastRef.current;
    lastRef.current = fields;
    if (last === null || reducedMotion) return;
    fields.forEach((field, index) => {
      const before = last[index];
      const input = rowsRef.current?.children[index]?.querySelector("input");
      // A roll says the words changed: words that read the same (a cleared field showing its name
      // again) swap without one.
      const changed =
        before !== undefined &&
        before.signature !== field.signature &&
        (before.text || field.label) !== (field.text || field.label);
      // Engines without Web Animations (test DOMs, very old browsers) simply swap.
      if (!changed || field.still || !input || !("animate" in input)) return;
      setRolls((current) => ({
        ...current,
        [field.id]: {
          text: before.text === "" ? field.label : before.text,
          placeholder: before.text === "",
          turn: (current[field.id]?.turn ?? 0) + 1,
        },
      }));
      input.animate(ROLL_IN_KEYFRAMES, ROLL_TIMING);
    });
  });

  const endRoll = (id: string, turn: number) => {
    setRolls((current) =>
      current[id]?.turn === turn ? { ...current, [id]: undefined } : current,
    );
  };
  return { rolls, endRoll };
}

/** The old words of a rolling field, leaving above as the new ones come up (decorative). */
export function FieldRollOut({
  className,
  roll,
  onDone,
}: {
  className: string;
  roll: FieldRoll | undefined;
  onDone: (turn: number) => void;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  const turn = roll?.turn ?? 0;
  const done = useStableCallback(() => {
    onDone(turn);
  });
  useLayoutEffect(() => {
    const animation = ref.current?.animate(ROLL_OUT_KEYFRAMES, ROLL_TIMING);
    if (animation === undefined) return;
    animation.onfinish = done;
    return () => {
      animation.cancel();
    };
  }, [done]);
  return (
    <span
      ref={ref}
      className={className}
      data-placeholder={roll?.placeholder ? "" : undefined}
      aria-hidden="true"
    >
      {roll?.text}
    </span>
  );
}

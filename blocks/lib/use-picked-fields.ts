/**
 * usePickedFields: the places picked for a pair of fields, laid over the values the fields came
 * with, and the step after each. A pick sets a field's value; a clear empties it, even of a value it
 * came with; the picks can be held here or by the app (`picked`). A place that lands by itself (a
 * reel stopping, a pin dropping) stays in view `holdMs` first; then `onMoveOn` gets the other field
 * while it is still empty, or `null` once both have a place. A new landing restarts the hold;
 * `cancelHold` drops it when the person moves on first.
 * Docs: https://airflib.com/docs/lib#use-picked-fields
 */
"use client";

import { useEffect, useMemo, useState } from "react";

import { useControllable } from "./use-controllable";
import { useStableCallback } from "./use-stable-callback";

interface PickableField {
  id: string;
  value?: string;
}

/** Places picked so far, by field id; `null` marks a field emptied by hand. */
export type PickedPlaces = Readonly<Record<string, string | null>>;

interface UsePickedFieldsOptions {
  /** Controlled picks; leave out to hold them here. */
  picked?: PickedPlaces | undefined;
  onPickedChange?: ((picked: PickedPlaces) => void) | undefined;
  onPick?: ((field: string, value: string) => void) | undefined;
  /** How long a landed place stays in view before moving on. */
  holdMs: number;
  /** After a landing: the field to fill next, or `null` when both are filled. */
  onMoveOn: (next: string | null) => void;
}

export function usePickedFields<Field extends PickableField>(
  fields: readonly [Field, Field],
  {
    picked: pickedProp,
    onPickedChange,
    onPick,
    holdMs,
    onMoveOn,
  }: UsePickedFieldsOptions,
): {
  filled: readonly [Field, Field];
  pick: (field: string, value: string) => void;
  clear: (field: string) => void;
  land: (field: string, value: string) => void;
  cancelHold: () => void;
} {
  // `null` marks a field emptied by hand, hiding a value it came with.
  const [picked, setPicked] = useControllable<PickedPlaces>({
    value: pickedProp,
    defaultValue: {},
    onChange: onPickedChange,
  });
  // The field last landed in, and a count, so landing twice in the same field holds again.
  const [landing, setLanding] = useState<{ field: string; count: number } | null>(null);
  const [first, second] = fields;
  // The same pair until a pick or a field changes, so what draws the fields need not draw again.
  const filled: readonly [Field, Field] = useMemo(
    () => [withPick(first, picked[first.id]), withPick(second, picked[second.id])],
    [first, second, picked],
  );
  // Reads the fields and `onMoveOn` as they are when the hold ends, not as they were when it began.
  const moveOnFrom = useStableCallback((landedIn: string) => {
    const [one, other] = filled;
    const next = landedIn === one.id ? other : one;
    onMoveOn(next.value === undefined ? next.id : null);
  });

  useEffect(() => {
    if (landing === null) return;
    const timer = window.setTimeout(() => {
      moveOnFrom(landing.field);
    }, holdMs);
    return () => {
      window.clearTimeout(timer);
    };
  }, [landing, holdMs, moveOnFrom]);

  const pick = (field: string, value: string) => {
    setPicked({ ...picked, [field]: value });
    onPick?.(field, value);
  };

  return {
    filled,
    pick,
    clear: (field) => {
      setPicked({ ...picked, [field]: null });
    },
    land: (field, value) => {
      pick(field, value);
      setLanding((current) => ({ field, count: (current?.count ?? 0) + 1 }));
    },
    cancelHold: () => {
      setLanding(null);
    },
  };
}

function withPick<Field extends PickableField>(
  field: Field,
  value: string | null | undefined,
): Field {
  if (value === undefined) return field;
  const next = { ...field };
  if (value === null) delete next.value;
  else next.value = value;
  return next;
}

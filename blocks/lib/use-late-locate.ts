/**
 * useLateLocate: useLocate for a form the visitor keeps using while the location is looked up. An
 * answer that finds them where they asked lands as usual. Once they have moved on (`movedOn`), it
 * only fills the field it was asked for, and not even that if the field was changed meanwhile, so a
 * slow lookup never takes them anywhere or writes over their own choice.
 * Docs: https://airflib.com/docs/lib#use-late-locate
 */
"use client";

import { useRef, useLayoutEffect } from "react";

import { type LocatePhase, useLocate } from "./use-locate";

interface LateLocateOptions {
  /** What the asked field holds now. */
  inFirstField: string | undefined;
  /** The visitor is still there: fill the field and go on from it. */
  land: (name: string) => void;
  /** They have moved on: fill the field and nothing else. */
  fill: (name: string) => void;
}

export function useLateLocate(
  onLocate: () => { name: string } | Promise<{ name: string }>,
  options: LateLocateOptions,
): { phase: LocatePhase; locate: () => void; movedOn: () => void } {
  // The answer is read against the form as it is when it comes, not as it was when asked for.
  const latest = useRef(options);
  useLayoutEffect(() => {
    latest.current = options;
  });
  // What stood when the location was asked for, and whether the visitor has done anything since.
  const asked = useRef({ held: options.inFirstField, moved: false });
  const { phase, locate } = useLocate(onLocate, (place) => {
    const { inFirstField, land, fill } = latest.current;
    if (!asked.current.moved) land(place.name);
    else if (asked.current.held === inFirstField) fill(place.name);
  });

  return {
    phase,
    locate: () => {
      // Pressed again while it looks, they are waiting for it once more.
      asked.current = { held: latest.current.inFirstField, moved: false };
      locate();
    },
    movedOn: () => {
      asked.current.moved = true;
    },
  };
}

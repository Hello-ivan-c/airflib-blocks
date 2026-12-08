/**
 * useFieldErase: a field's clear button first wipes the text away, then empties the field. A press
 * marks the input `data-erasing`, which the block's CSS draws as the wipe (end first, softening
 * as it goes), for as long as the stylesheet says in the custom property named by `durationVar`
 * (Input's `--input-erase`), read as the wipe starts, so the two cannot drift apart. Then the
 * field is emptied as typing would empty it, so `onChange` and form libraries hear it, and the
 * caret stays in it. With reduced motion it empties at once; a second press mid-wipe waits for the
 * first.
 * Docs: https://airflib.com/docs/lib#use-field-erase
 */
"use client";

import { type RefObject, useEffect, useState } from "react";

import { cssTime } from "./css-time";
import { setInputValue } from "./set-input-value";
import { useReducedMotion } from "./use-reduced-motion";

export interface FieldErase {
  /** The wipe is running: the text is still in the field, on its way out. */
  erasing: boolean;
  /** Starts the wipe, or with reduced motion empties the field at once. */
  erase: () => void;
}

export function useFieldErase(
  inputRef: RefObject<HTMLInputElement | null>,
  durationVar: string,
): FieldErase {
  const reducedMotion = useReducedMotion();
  const [erasing, setErasing] = useState(false);

  // The wipe runs as long as the CSS's, then the field empties; unmounted before, nothing is left
  // waiting.
  useEffect(() => {
    const input = inputRef.current;
    if (!erasing || !input) return undefined;
    const timer = window.setTimeout(
      () => {
        input.removeAttribute("data-erasing");
        setErasing(false);
        emptyField(input);
      },
      cssTime(input, durationVar),
    );
    return () => {
      window.clearTimeout(timer);
    };
  }, [erasing, inputRef, durationVar]);

  const erase = () => {
    const input = inputRef.current;
    if (!input || erasing) return;
    if (reducedMotion) {
      emptyField(input);
      return;
    }
    input.setAttribute("data-erasing", "");
    setErasing(true);
  };

  return { erasing, erase };
}

/** Empties the field as typing would, so `onChange` and form libraries hear it, and keeps typing there. */
function emptyField(input: HTMLInputElement): void {
  setInputValue(input, "");
  input.focus();
}

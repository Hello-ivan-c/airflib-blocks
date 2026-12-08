/**
 * useFocusWithin: tells whether the focus is anywhere inside an element, as CSS's `:focus-within`
 * does, for what CSS alone cannot do with it (a data attribute, a sound, a label held up). Moving
 * between two things inside it never counts as leaving, and an element focused before the hook
 * could listen (`autoFocus`) is focused from the start.
 * Docs: https://airflib.com/docs/lib#use-focus-within
 */
"use client";

import { type RefObject, useEffect } from "react";

/** `onChange` must keep one identity (a state setter does): a new one listens afresh. */
export function useFocusWithin(
  boxRef: RefObject<HTMLElement | null>,
  onChange: (focused: boolean) => void,
): void {
  useEffect(() => {
    const box = boxRef.current;
    if (!box) return undefined;
    if (box.contains(document.activeElement)) onChange(true);
    const enter = () => {
      onChange(true);
    };
    const leave = (event: FocusEvent) => {
      if (event.relatedTarget instanceof Node && box.contains(event.relatedTarget)) {
        return;
      }
      onChange(false);
    };
    box.addEventListener("focusin", enter);
    box.addEventListener("focusout", leave);
    return () => {
      box.removeEventListener("focusin", enter);
      box.removeEventListener("focusout", leave);
    };
  }, [boxRef, onChange]);
}

/**
 * usePasswordReveal: shows or hides what is typed in a password input, keeping the focus and the
 * caret where they were. A press on the eye button never takes the focus from the input (so a
 * phone keeps its keyboard up), and the selection, which some browsers drop when the input's type
 * changes, is put back. While the browser is offering a value over the input (Chrome's strong
 * password, a saved one), the input lets go of the focus and takes it back first, so the browser
 * closes its offer: switched under it, the offer hides what was typed and draws nothing instead.
 * Docs: https://airflib.com/docs/lib#use-password-reveal
 */
"use client";

import {
  type PointerEvent,
  type RefObject,
  useLayoutEffect,
  useRef,
  useState,
} from "react";

export interface PasswordReveal {
  /** Whether the password is shown as text. */
  shown: boolean;
  /** Shows a hidden password, hides a shown one. */
  toggle: () => void;
  /** For the eye button's `onPointerDown`: keeps the focus in the input. */
  keepFocus: (event: PointerEvent) => void;
}

export function usePasswordReveal(
  input: RefObject<HTMLInputElement | null>,
): PasswordReveal {
  const [shown, setShown] = useState(false);
  const selection = useRef<{ start: number; end: number } | null>(null);

  useLayoutEffect(() => {
    const element = input.current;
    const saved = selection.current;
    selection.current = null;
    if (saved && element && element === document.activeElement) {
      element.setSelectionRange(saved.start, saved.end);
    }
  }, [input, shown]);

  return {
    shown,
    toggle: () => {
      const element = input.current;
      const start = element?.selectionStart;
      const end = element?.selectionEnd;
      if (typeof start === "number" && typeof end === "number") {
        selection.current = { start, end };
      }
      if (element && element === document.activeElement && isOffered(element)) {
        element.blur();
        element.focus({ preventScroll: true });
      }
      setShown((current) => !current);
    },
    keepFocus: (event) => {
      if (event.button === 0) event.preventDefault();
    },
  };
}

/** Whether the browser is offering or has filled a value over the input. */
function isOffered(element: HTMLInputElement): boolean {
  try {
    return element.matches(":autofill");
  } catch {
    // Browsers from before the standard name know only their own.
    return element.matches(":-webkit-autofill");
  }
}

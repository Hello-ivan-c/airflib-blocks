/**
 * useCodeField: one real text field that drives a row of boxes, one per character of a one-time code.
 * A single field is what keeps the SMS autofill, a paste and screen readers working; the boxes are
 * only drawn. The hook keeps which box the caret is in, and selects that box's character in the field,
 * so the next key replaces it and Backspace deletes it, exactly as the browser edits text.
 * Docs: https://airflib.com/docs/lib#use-code-field
 */
"use client";

import {
  type ChangeEvent,
  type ClipboardEvent,
  type KeyboardEvent,
  type MouseEvent,
  type SyntheticEvent,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";

import {
  type CodeCharacters,
  editedCode,
  isCodeCharacter,
  pastedCode,
} from "./code-characters";

/** Arrow keys and Home/End move between the boxes; where each one goes. */
const BOX_MOVES: Record<string, (box: number, lastBox: number) => number> = {
  ArrowLeft: (box) => box - 1,
  ArrowRight: (box) => box + 1,
  Home: () => 0,
  End: (_box, lastBox) => lastBox,
};

export interface UseCodeFieldOptions {
  /** The code so far, already cut to `length`. */
  code: string;
  length: number;
  /** What the code is made of: digits only, or digits and letters. */
  characters: CodeCharacters;
  /** Called with the code after an edit, only when it changed. */
  onCode: (next: string) => void;
  /** Focus the field once it is on the page. */
  autoFocus: boolean;
  /**
   * False while the field takes no keys (read-only: checked, confirmed). It then holds a plain caret
   * after the code instead of a selected character, which would show a phone's selection handles
   * with nothing to replace. @default true
   */
  takesKeys?: boolean | undefined;
  /** A character typed that the code cannot hold, and the box it was typed into. */
  onRefuse?: ((char: string, box: number) => void) | undefined;
}

export function useCodeField({
  code,
  length,
  characters,
  onCode,
  autoFocus,
  takesKeys = true,
  onRefuse,
}: UseCodeFieldOptions) {
  const fieldRef = useRef<HTMLInputElement>(null);
  const [focused, setFocused] = useState(false);
  const [box, setBox] = useState(0);
  // The caret never passes the first empty box: a code has no gaps.
  const lastBox = Math.min(code.length, length - 1);
  const activeBox = Math.min(box, lastBox);

  useEffect(() => {
    if (autoFocus) fieldRef.current?.focus();
  }, [autoFocus]);

  useLayoutEffect(() => {
    const field = fieldRef.current;
    if (field && focused) placeCaret(field, takesKeys, activeBox, code.length);
  }, [focused, takesKeys, activeBox, code.length]);

  const commit = (next: string, caret: number) => {
    setBox(caret);
    if (next !== code) onCode(next);
  };

  const fieldProps = {
    ref: fieldRef,
    value: code,
    onChange: (event: ChangeEvent<HTMLInputElement>) => {
      const field = event.currentTarget;
      // Taking no keys means no edits of any kind: a script setting the value (an autofill
      // extension, a demo) cannot change a code while it is checked or confirmed.
      if (field.readOnly) return;
      // A phone's keyboard sends no key to refuse: a character it typed, added or over another, is
      // read here and refused whole, so it never takes the place of a character already there.
      // A paste is not this: it arrives through onPaste, and an autofill brings the whole code.
      const typed = field.value.length <= code.length + 1;
      const refused = typed ? refusedIn(field.value, characters) : "";
      if (refused !== "") {
        onRefuse?.(refused, activeBox);
        return;
      }
      const next = editedCode(code, field.value, length, characters);
      commit(next, Math.min(field.selectionStart ?? next.length, next.length));
    },
    // A pasted code fills every box at once, whatever spaces or dashes it came with.
    onPaste: (event: ClipboardEvent<HTMLInputElement>) => {
      event.preventDefault();
      if (event.currentTarget.readOnly) return;
      const pasted = pastedCode(event.clipboardData.getData("text"), length, characters);
      if (pasted !== "") commit(pasted, pasted.length);
    },
    onKeyDown: (event: KeyboardEvent<HTMLInputElement>) => {
      const move = BOX_MOVES[event.key];
      if (move) {
        event.preventDefault();
        setBox(clamp(move(activeBox, lastBox), lastBox));
      } else if (typesCharacter(event) && event.repeat) {
        // A key held down types once: never a run of the same character, or of refusals.
        event.preventDefault();
      } else if (typesCharacter(event) && !isCodeCharacter(event.key, characters)) {
        event.preventDefault();
        // A field taking no keys (checked, confirmed, emptying) refuses nothing either: it is not
        // being typed into.
        if (!event.currentTarget.readOnly) onRefuse?.(event.key, activeBox);
      }
    },
    // The field covers every box: a tap goes to the box under it, or to the first empty one.
    onClick: (event: MouseEvent<HTMLInputElement>) => {
      const bounds = event.currentTarget.getBoundingClientRect();
      if (bounds.width === 0) return;
      const tapped = Math.floor(((event.clientX - bounds.left) / bounds.width) * length);
      setBox(clamp(tapped, lastBox));
    },
    // A selection moved some other way (a long press, the system's keys) snaps back to a box.
    onSelect: (event: SyntheticEvent<HTMLInputElement>) => {
      const field = event.currentTarget;
      const caretBox = clamp(field.selectionStart ?? 0, lastBox);
      setBox(caretBox);
      placeCaret(field, takesKeys, caretBox, code.length);
    },
    onFocus: () => {
      setFocused(true);
      setBox(lastBox);
    },
    onBlur: () => {
      setFocused(false);
    },
  };

  /** A whole code put in from outside (a suggestion): the caret goes past it, as after a paste. */
  const fill = (next: string) => {
    commit(next, next.length);
  };

  return { fieldProps, focused, activeBox, fill };
}

/**
 * Selects the character in `box` so the next key replaces it; an empty box gets a plain caret, and
 * so does a field taking no keys, after the code.
 */
function placeCaret(
  field: HTMLInputElement,
  takesKeys: boolean,
  box: number,
  filled: number,
): void {
  const start = takesKeys ? box : filled;
  const end = takesKeys && box < filled ? box + 1 : start;
  if (field.selectionStart !== start || field.selectionEnd !== end) {
    field.setSelectionRange(start, end);
  }
}

function clamp(box: number, lastBox: number): number {
  return Math.max(0, Math.min(box, lastBox));
}

/** The one character of `raw` the code cannot hold, or "". */
function refusedIn(raw: string, characters: CodeCharacters): string {
  return Array.from(raw).find((char) => !isCodeCharacter(char, characters)) ?? "";
}

/** A key that types a character, not a shortcut: shortcuts (copy, paste, select all) pass. */
function typesCharacter(event: KeyboardEvent): boolean {
  return event.key.length === 1 && !event.metaKey && !event.ctrlKey && !event.altKey;
}

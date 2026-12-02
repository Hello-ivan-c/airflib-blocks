/**
 * Input's clear button, on plain text: a cross that keeps the focus in the field as it is pressed,
 * and stays in the page while switched off so it can fade in and out.
 * Docs: https://airflib.com/components/input
 */
"use client";

import { playPressSound, useSound } from "../../../lib/use-sound";
import type { InputLabels } from "../input.types";

// ── Constants ─────────────────────────────

const PREFIX = "input";
/** Clearing is a "never mind": the cancel family's tick, as airflib's other clear buttons sound. */
const CLEAR_SOUND = { cancel: 0.72, durationMs: 10, gain: 0.64 } as const;

// ── Part ──────────────────────────────────

interface InputClearProps {
  /** Off, it stays in the page to fade out of a blur, and takes no presses and no focus. */
  shown: boolean;
  erase: () => void;
  sound: boolean;
  text: InputLabels;
}

export function InputClear({ shown, erase, sound, text }: InputClearProps) {
  // Your sound here: each `useSound` plays what lib/use-sound's `YOUR_SOUND` does.
  const playClear = useSound("tap-cancel", CLEAR_SOUND);

  return (
    <button
      type="button"
      className={`${PREFIX}__clear`}
      aria-label={text.clear}
      aria-hidden={shown ? undefined : true}
      tabIndex={shown ? undefined : -1}
      data-shown={shown ? "" : undefined}
      onPointerDown={(event) => {
        // A press on the cross keeps the focus in the field where the browser honours it: no blur
        // and refocus, so the outline does not blink.
        event.preventDefault();
        if (sound) playPressSound(playClear, event);
      }}
      onClick={(event) => {
        if (sound) playPressSound(playClear, event);
        erase();
      }}
    >
      <svg className={`${PREFIX}__clear-glyph`} viewBox="0 0 20 20" aria-hidden="true">
        <path d="M5.5 5.5l9 9M14.5 5.5l-9 9" />
      </svg>
    </button>
  );
}

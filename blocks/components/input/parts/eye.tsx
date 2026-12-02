/**
 * Input's eye, on a password: shows or hides what is typed without taking the focus, so a phone
 * keeps its keyboard up and the caret stays where it was.
 * Docs: https://airflib.com/components/input
 */
"use client";

import { useId } from "react";

import type { PasswordReveal } from "../../../lib/use-password-reveal";
import { playPressSound, useSound } from "../../../lib/use-sound";
import type { InputLabels } from "../input.types";

// ── Constants ─────────────────────────────

const PREFIX = "input-eye";
/** A light switch: higher as the eye opens, lower as it closes. */
const EYE_SOUND = { muffle: 0.2, gain: 0.7 } as const;
/** The stroke through the eye, its top left to its bottom right, past the eye's edge. */
const SLASH = "M3 3l18 18";

// ── Part ──────────────────────────────────

interface InputEyeProps {
  reveal: PasswordReveal;
  /** The id of the input it shows and hides. */
  controls: string;
  disabled: boolean;
  sound: boolean;
  text: InputLabels;
}

export function InputEye({ reveal, controls, disabled, sound, text }: InputEyeProps) {
  // Your sound here: each `useSound` plays what lib/use-sound's `YOUR_SOUND` does.
  const playSwitch = useSound("switch", EYE_SOUND);
  // The gap the stroke cuts through the eye: one mask per field.
  const gap = `${PREFIX}-gap-${useId()}`;
  const play = () => {
    playSwitch({ on: !reveal.shown });
  };

  return (
    <button
      type="button"
      className={PREFIX}
      aria-label={reveal.shown ? text.hide : text.show}
      aria-controls={controls}
      disabled={disabled}
      onPointerDown={(event) => {
        reveal.keepFocus(event);
        if (sound) playPressSound(play, event);
      }}
      onClick={(event) => {
        if (sound) playPressSound(play, event);
        reveal.toggle();
      }}
    >
      {/* Open while hidden (a press shows), struck through while shown (a press hides): the
          stroke parts the eye around itself as it draws, the gap drawn with it. */}
      <svg className={`${PREFIX}__glyph`} viewBox="0 0 24 24" aria-hidden="true">
        <mask id={gap} maskUnits="userSpaceOnUse" x="0" y="0" width="24" height="24">
          <rect width="24" height="24" fill="#fff" stroke="none" />
          <path className={`${PREFIX}__slash ${PREFIX}__gap`} d={SLASH} pathLength="1" />
        </mask>
        <g mask={`url(#${gap})`}>
          <path d="M12 6c-4.4 0-7.4 2.4-9.1 4.2a2.6 2.6 0 0 0 0 3.6C4.6 15.6 7.6 18 12 18s7.4-2.4 9.1-4.2a2.6 2.6 0 0 0 0-3.6C19.4 8.4 16.4 6 12 6Z" />
          <circle cx="12" cy="12" r="2.5" />
        </g>
        <path className={`${PREFIX}__slash`} d={SLASH} pathLength="1" />
      </svg>
    </button>
  );
}

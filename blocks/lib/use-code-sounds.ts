/**
 * useCodeSounds: what a code input sounds like. A click as a tap takes the field, as Input's
 * does; a light key for each character and, for the last one, a click in its place as the check
 * starts; a soft undo as one is deleted; a thin "no" for one it cannot hold; a softer undo for a
 * wrong code; a press for "send again". Each is a named moment
 * that lib/use-sound plays as you choose: your own sounds, a haptic tap, or nothing.
 * `on={false}` keeps it all silent.
 * Docs: https://airflib.com/docs/lib#use-code-sounds
 */
"use client";

import { useEffect } from "react";

import { useSound } from "./use-sound";
import { useStableCallback } from "./use-stable-callback";

/** A key on a small, firm button: lighter than a press, so a whole code typed stays quiet. */
const KEY_SOUND = { muffle: 0.12, durationMs: 14, gain: 0.5 } as const;
/** The last key fills the code and the check starts: in its place, a click, as the site's header
 *  sections play. Never on top of a key, which would cover it. A tap into the field plays it too. */
const CHECK_SOUND = { on: true } as const;
/** A character deleted: a soft undo, lighter than a key. */
const DELETE_SOUND = { cancel: 0.3, durationMs: 10, gain: 0.45 } as const;
/** A character it cannot hold: a thin, sharp "no", well under a key. */
const REFUSE_SOUND = { cancel: 0.92, durationMs: 8, gain: 0.3 } as const;
/** A wrong code: a soft undo, never an alarm. */
const WRONG_SOUND = { cancel: 0.25, gain: 0.8 } as const;
const RESEND_SOUND = { muffle: 0.08, durationMs: 18, gain: 0.72 } as const;

export interface CodeSounds {
  /** A tap took the field: the click Input's own tap plays. */
  tap: () => void;
  /** A character went in; `last` when it filled the code. */
  key: (last: boolean) => void;
  /** A character went out. */
  remove: () => void;
  refuse: () => void;
  resend: () => void;
}

/** `shakes` counts the wrong codes: each one plays the undo once. */
export function useCodeSounds(on: boolean, shakes: number): CodeSounds {
  // Your sound here: each `useSound` plays what lib/use-sound's `YOUR_SOUND` does.
  const playKey = useSound("tap", KEY_SOUND);
  const playCheck = useSound("switch", CHECK_SOUND);
  const playDelete = useSound("tap-cancel", DELETE_SOUND);
  const playRefuse = useSound("tap-cancel", REFUSE_SOUND);
  const playWrong = useSound("tap-cancel", WRONG_SOUND);
  const playResend = useSound("tap", RESEND_SOUND);

  const knock = useStableCallback(() => {
    if (on) playWrong();
  });
  useEffect(() => {
    if (shakes > 0) knock();
  }, [shakes, knock]);

  return {
    tap: () => {
      if (on) playCheck();
    },
    key: (last) => {
      if (on) (last ? playCheck : playKey)();
    },
    remove: () => {
      if (on) playDelete();
    },
    refuse: () => {
      if (on) playRefuse();
    },
    resend: () => {
      if (on) playResend();
    },
  };
}

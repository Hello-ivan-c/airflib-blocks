/**
 * useAuthSounds: what a sign-in form sounds like. Three moments: a button pressed (a switch going
 * down), a field pressed (a switch going up) and a step back (an undo); and a fourth as the road
 * ends, timed to the check being drawn. The form listens for every press made without a pointer
 * (the keyboard's Enter and Space, a scripted tap), which no button's own pointer handler hears.
 * Docs: https://airflib.com/docs/lib#use-auth-sounds
 */
"use client";

import {
  type MouseEvent,
  type PointerEvent,
  type SyntheticEvent,
  useEffect,
  useRef,
} from "react";

import { playPressSound, useSound } from "./use-sound";
import { useStableCallback } from "./use-stable-callback";

// ── Constants ─────────────────────────────

/** How long before the check is drawn its sound starts, so it has sounded by the last stroke. */
const SUCCESS_LEAD_MS = 700;
/** A press on the back button sounds as an undo does: soft, and clearly a step back. */
const BACK_SOUND = { cancel: 0.48, durationMs: 11, gain: 0.7 } as const;
/** The form's parts that sound as a button does, by their class: `<prefix>__<part>`. */
const BUTTON_PARTS = ["button", "provider", "link"];
/** The part that sounds as a step back. */
const BACK_PART = "back";

// ── Types ─────────────────────────────────

/** Goes on a button of the form: its press sounds, and leaves the focus where it is. */
export interface AuthPress {
  onMouseDown: (event: SyntheticEvent) => void;
  onPointerDown: (event: { type: string; button?: number }) => void;
}

export interface AuthSounds {
  /** For a button, a provider and a link. */
  tap: AuthPress;
  /** For the back button. */
  back: AuthPress;
  /** Goes on the form, as `onPointerDown` and `onClickCapture`: it only listens. */
  heard: (event: PointerEvent<HTMLElement> | MouseEvent<HTMLElement>) => void;
  /**
   * Call as a check starts to be drawn, with how long the drawing takes: the sound comes as the
   * check is finished, not as it starts.
   */
  checkLands: (drawnInMs: number) => void;
}

// ── Hook ──────────────────────────────────

/** `prefix` is the form's class prefix; with `sound` off nothing is played. */
export function useAuthSounds(prefix: string, sound: boolean): AuthSounds {
  // Your sound here: `useSound` plays what lib/use-sound's `YOUR_SOUND` does.
  const playSwitch = useSound("switch");
  const playBack = useSound("tap-cancel", BACK_SOUND);
  const playSuccess = useSound("success");
  const playButton = () => {
    playSwitch({ on: false });
  };

  const success = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(
    () => () => {
      clearTimeout(success.current);
    },
    [],
  );
  const checkLands = useStableCallback((drawnInMs: number) => {
    if (!sound) return;
    clearTimeout(success.current);
    success.current = setTimeout(playSuccess, Math.max(0, drawnInMs - SUCCESS_LEAD_MS));
  });

  const pressed = (play: () => void): AuthPress => ({
    // A press on one of the form's buttons leaves the focus where it is: an empty field keeps its
    // button out under the finger, in Safari too, where a pressed button takes no focus.
    onMouseDown: (event) => {
      event.preventDefault();
    },
    onPointerDown: (event) => {
      if (sound) playPressSound(play, event);
    },
  });

  const heard: AuthSounds["heard"] = (event) => {
    const { target } = event;
    if (!sound || !(target instanceof Element)) return;
    const on = (part: string) => target.closest(`.${prefix}__${part}`) !== null;
    if (target instanceof HTMLInputElement) {
      playPressSound(() => {
        playSwitch({ on: true });
      }, event);
    } else if (event.type !== "click") {
      // A pointer on a button is heard by the button itself.
    } else if (on(BACK_PART)) {
      playPressSound(playBack, event);
    } else if (BUTTON_PARTS.some(on)) {
      playPressSound(playButton, event);
    }
  };

  return { tap: pressed(playButton), back: pressed(playBack), heard, checkLands };
}

/**
 * useSound: the place for your own sound. A block calls it at each moment that could sound (a
 * press, a swipe, a tick) with that moment's name. airflib ships no sounds, so it does nothing
 * until you write `YOUR_SOUND` below; every block then plays through it. By the name, play your
 * own sounds, give a haptic tap, both, or anything else.
 * Docs: https://airflib.com/docs/lib#use-sound
 */
"use client";

import { createContext, useCallback, useContext, useEffect } from "react";

import type { SoundName, TapOptions } from "./sound-types";

/** What plays the sounds. `null` in the context silences everything under it. */
export interface SoundPlayer {
  play: (name: SoundName, options: TapOptions) => void;
  /** Prepares the clips ahead of the first play, so it is not late. */
  warm: () => void;
}

const YOUR_SOUND: SoundPlayer = {
  // Your sound here, for example:
  // play: (name) => void new Audio(`/sounds/${name}.mp3`).play(),
  // or a haptic tap, where the device has one:
  // play: (name) => void navigator.vibrate?.(name === "success" ? [12, 40, 12] : 8),
  play: () => undefined,
  // Load it ahead here, if it needs loading.
  warm: () => undefined,
};

export const SoundContext = createContext<SoundPlayer | null>(YOUR_SOUND);

/**
 * Returns a stable play function for one named sound.
 * Tap: `muffle` / `durationMs` / `gain` / `playbackRate`.
 * Tap cancel: `cancel` (0 soft undo → 1 sharp dismiss) / `durationMs` / `gain`.
 * Scrub: `fill` (0 empty → 1 full, raises pitch) / `durationMs` / `gain`.
 * Switch: `on` / `muffle` / `durationMs` / `gain` / `playbackRate` (pitch thins the flip).
 * Segment: `index` (0…1 along the row) / `muffle` / `durationMs` / `gain`.
 * Swipe: `muffle` / `durationMs` / `gain` / `playbackRate` — card fling release.
 * Any: `pan` (−1 left → 1 right) places it, so a run of sounds can travel.
 * Pass runtime options to override hook defaults (e.g. live `fill` while dragging).
 */
export function useSound(
  name: SoundName,
  options?: TapOptions,
): (runtime?: TapOptions) => void {
  const player = useContext(SoundContext);
  useEffect(() => {
    player?.warm();
  }, [player]);
  const muffle = options?.muffle;
  const cancel = options?.cancel;
  const fill = options?.fill;
  const on = options?.on;
  const index = options?.index;
  const durationMs = options?.durationMs;
  const gain = options?.gain;
  const playbackRate = options?.playbackRate;
  const pan = options?.pan;
  return useCallback(
    (runtime?: TapOptions) => {
      if (player === null) return;
      const next: TapOptions = {};
      if (muffle !== undefined) next.muffle = muffle;
      if (cancel !== undefined) next.cancel = cancel;
      if (fill !== undefined) next.fill = fill;
      if (on !== undefined) next.on = on;
      if (index !== undefined) next.index = index;
      if (durationMs !== undefined) next.durationMs = durationMs;
      if (gain !== undefined) next.gain = gain;
      if (playbackRate !== undefined) next.playbackRate = playbackRate;
      if (pan !== undefined) next.pan = pan;
      if (runtime) Object.assign(next, runtime);
      player.play(name, next);
    },
    [player, name, muffle, cancel, fill, on, index, durationMs, gain, playbackRate, pan],
  );
}

/**
 * Fire on press, not release: primary `pointerdown`, or a keyboard `click`
 * (`detail === 0`). Pair with the real action on `onClick`.
 */
export function playPressSound(
  play: () => void,
  event: { type: string; button?: number; detail?: number },
): void {
  if (event.type === "pointerdown" && (event.button ?? 0) === 0) play();
  else if (event.type === "click" && event.detail === 0) play();
}

export type { SoundName, TapOptions };

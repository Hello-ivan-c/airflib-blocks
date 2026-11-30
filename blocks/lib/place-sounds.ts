/**
 * usePlaceSounds: how a place block sounds, press by press. A field takes a deep, dull tick, as a
 * card does in a row; a place picked from a list only a light tick, since the list is browsed,
 * not struck; the back chevron and the cross a soft cancel, both being ways out. Each plays only
 * while `sound` is on.
 * Docs: https://airflib.com/docs/lib#place-sounds
 */
"use client";

import { playPressSound, useSound } from "./use-sound";

interface Press {
  type: string;
  button?: number;
  detail?: number;
}

/** The same press sound as Card browse: a deep, dull tick, as through wool. */
const FIELD_SOUND = {
  muffle: 0.3,
  durationMs: 10,
  gain: 0.15,
  playbackRate: 1.48,
} as const;
const PICK_SOUND = { muffle: 0, durationMs: 9, gain: 0.34, playbackRate: 1.3 } as const;
const DISMISS_SOUND = { cancel: 0.6, durationMs: 14, gain: 0.66 } as const;

/** The ways out: the chevron's press, and the cross's (`null` with sound off). */
export interface DismissSounds {
  back: (event: Press) => void;
  close: (() => void) | null;
}

export function usePlaceSounds(sound: boolean): {
  field: (event: Press) => void;
  pick: (event: Press) => void;
  dismiss: DismissSounds;
} {
  // Your sound here: each `useSound` plays what lib/use-sound's `YOUR_SOUND` does.
  const playField = useSound("switch", FIELD_SOUND);
  const playPick = useSound("tap", PICK_SOUND);
  const playDismiss = useSound("tap-cancel", DISMISS_SOUND);
  const on = (play: () => void) => (event: Press) => {
    if (sound) playPressSound(play, event);
  };
  return {
    field: on(playField),
    pick: on(playPick),
    dismiss: { back: on(playDismiss), close: sound ? playDismiss : null },
  };
}

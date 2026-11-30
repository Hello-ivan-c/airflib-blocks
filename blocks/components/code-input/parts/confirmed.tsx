/**
 * Code input's "Confirmed": a right code's words, coming up from below into the boxes run together,
 * behind a check that draws itself, with a sound as they come; let go, they dissolve where they
 * stand before the boxes part. Drawn only: screen readers hear it from the field.
 * Docs: https://airflib.com/components/code-input
 */
"use client";

import { useEffect } from "react";

import { useSound } from "../../../lib/use-sound";
import { useStableCallback } from "../../../lib/use-stable-callback";

/** The sound of a code taken: the site's "copied", a rising double tap. */
const CONFIRMED_SOUND = { muffle: 0.04, durationMs: 320, gain: 1.35 } as const;

export function CodeInputConfirmed({
  words,
  leaving,
  comesInMs,
  sound,
}: {
  words: string;
  leaving: boolean;
  /** When the words come up, once the boxes have run together (the block's CSS waits as long). */
  comesInMs: number;
  sound: boolean;
}) {
  // Your sound here: `useSound` plays what lib/use-sound's `YOUR_SOUND` does.
  const playConfirmed = useSound("success", CONFIRMED_SOUND);
  const chime = useStableCallback(() => {
    if (sound) playConfirmed();
  });
  // Once, as the words come; never again while they stand.
  useEffect(() => {
    const timer = window.setTimeout(chime, comesInMs);
    return () => {
      window.clearTimeout(timer);
    };
  }, [chime, comesInMs]);

  return (
    <span
      className="code-input-confirmed"
      // Said by the field's own words for screen readers, once.
      aria-hidden="true"
      data-leaving={leaving ? "" : undefined}
    >
      <svg className="code-input-confirmed__check" viewBox="0 0 24 24" aria-hidden="true">
        <path d="M5 12.5 10 17.5 19 7" pathLength="1" />
      </svg>
      <span className="code-input-confirmed__words">{words}</span>
    </span>
  );
}

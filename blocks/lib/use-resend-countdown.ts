/**
 * useResendCountdown: the seconds left before a code may be sent again, counted down to zero, and a
 * restart for when it has been. It counts against the clock, not the ticks, so a phone that slept
 * or a tab the browser throttled shows the right number the moment it is back. `formatCountdown`
 * reads it as a clock does.
 * Docs: https://airflib.com/docs/lib#use-resend-countdown
 */
"use client";

import { useCallback, useEffect, useState } from "react";

const MS_PER_SECOND = 1000;
const SECONDS_PER_MINUTE = 60;

/** Returns the whole seconds left (0 once it may be sent again) and a restart from `seconds`. */
export function useResendCountdown(
  seconds: number,
): [secondsLeft: number, restart: () => void] {
  const [secondsLeft, setSecondsLeft] = useState(seconds);
  const [round, setRound] = useState(0);

  useEffect(() => {
    const deadline = Date.now() + seconds * MS_PER_SECOND;
    let timer = 0;
    const tick = () => {
      const msLeft = deadline - Date.now();
      setSecondsLeft(Math.max(0, Math.ceil(msLeft / MS_PER_SECOND)));
      // The next tick lands as the shown second runs out, not a second after this one.
      if (msLeft <= 0) return;
      timer = window.setTimeout(tick, msLeft % MS_PER_SECOND || MS_PER_SECOND);
    };
    timer = window.setTimeout(tick, 0);
    return () => {
      window.clearTimeout(timer);
    };
  }, [seconds, round]);

  const restart = useCallback(() => {
    setSecondsLeft(seconds);
    setRound((count) => count + 1);
  }, [seconds]);

  return [secondsLeft, restart];
}

/** The seconds left as a clock reads them: 75 → "1:15", 9 → "0:09". */
export function formatCountdown(seconds: number): string {
  const minutes = Math.floor(seconds / SECONDS_PER_MINUTE);
  return `${String(minutes)}:${String(seconds % SECONDS_PER_MINUTE).padStart(2, "0")}`;
}

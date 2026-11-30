/**
 * useLocate: "start from where you are". Asks the app for the current place (sync or async) and
 * walks through its phases: `idle`, `locating` while it waits, then `found` for a moment, so the
 * user sees the place was found. The place is handed on as soon as it is known. A lookup that fails says so for a while before going back to `idle`: `denied` when
 * the browser was refused access to the location (a GeolocationPositionError with
 * PERMISSION_DENIED), `failed` for anything else. A new lookup can start from either.
 * Docs: https://airflib.com/docs/lib#use-locate
 */
"use client";

import { useEffect, useRef, useState } from "react";

export type LocatePhase = "idle" | "locating" | "found" | "failed" | "denied";

/** How long `found` stays on show before the glyph turns back. */
const FOUND_HOLD_MS = 1300;
/** A failure stays long enough to be read. */
const FAILED_HOLD_MS = 3200;

export function useLocate<T>(
  onLocate: () => T | Promise<T>,
  onFound: (result: T) => void,
): { phase: LocatePhase; locate: () => void } {
  const [phase, setPhase] = useState<LocatePhase>("idle");
  const timers = useRef<number[]>([]);
  // A lookup that answers after the block has gone does nothing.
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    const pending = timers.current;
    return () => {
      mounted.current = false;
      pending.forEach((timer) => {
        window.clearTimeout(timer);
      });
    };
  }, []);

  const later = (ms: number, then: () => void) => {
    timers.current.push(window.setTimeout(then, ms));
  };

  const locate = () => {
    if (phase === "locating" || phase === "found") return;
    // A retry after a failure: the old failure's way back to idle must not cut this lookup short.
    timers.current.forEach((timer) => {
      window.clearTimeout(timer);
    });
    timers.current.length = 0;
    setPhase("locating");
    // A lookup that throws before it can promise anything fails like one that rejects.
    new Promise<T>((resolve) => {
      resolve(onLocate());
    }).then(
      (result) => {
        if (!mounted.current) return;
        setPhase("found");
        later(0, () => {
          onFound(result);
        });
        later(FOUND_HOLD_MS, () => {
          setPhase("idle");
        });
      },
      (reason: unknown) => {
        if (!mounted.current) return;
        setPhase(isDenied(reason) ? "denied" : "failed");
        later(FAILED_HOLD_MS, () => {
          setPhase("idle");
        });
      },
    );
  };

  return { phase, locate };
}

/** The browser was refused the location (by the person, or by the site's settings). */
function isDenied(reason: unknown): boolean {
  return (
    typeof GeolocationPositionError !== "undefined" &&
    reason instanceof GeolocationPositionError &&
    reason.code === reason.PERMISSION_DENIED
  );
}

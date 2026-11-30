/**
 * useLaggedValue: a value that follows another one a short beat later, and whether it is still on
 * its way. Lets what is on screen leave (a quick fade out) before what replaces it comes in.
 * Docs: https://airflib.com/docs/lib#use-lagged-value
 */
"use client";

import { useEffect, useState } from "react";

/** Returns the value to show and `true` while it still lags behind the latest one. */
export function useLaggedValue<Value>(
  value: Value,
  delayMs: number,
): [shown: Value, leaving: boolean] {
  const [shown, setShown] = useState(value);

  useEffect(() => {
    if (Object.is(shown, value)) return;
    const timer = window.setTimeout(() => {
      setShown(value);
    }, delayMs);
    return () => {
      window.clearTimeout(timer);
    };
  }, [value, shown, delayMs]);

  return [shown, !Object.is(shown, value)];
}

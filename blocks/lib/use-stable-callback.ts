/**
 * useStableCallback: a function that keeps one identity for the life of the component and always
 * runs the latest `callback`. Pass it to a memoized child, or list it in an effect's dependencies,
 * without either running again when the callback's closure changes. Call it from event handlers
 * and effects, never while rendering: during a render it may still run the previous callback.
 * Docs: https://airflib.com/docs/lib#use-stable-callback
 */
"use client";

import { useCallback, useLayoutEffect, useRef } from "react";

export function useStableCallback<Args extends unknown[], Result>(
  callback: (...args: Args) => Result,
): (...args: Args) => Result {
  const latest = useRef(callback);

  useLayoutEffect(() => {
    latest.current = callback;
  });

  return useCallback((...args: Args) => latest.current(...args), []);
}

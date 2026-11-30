/**
 * useMorphing: whether something is still gliding from one mode to the other, such as a row
 * unfolding or folding. It turns true in the very render the mode changes, so the glide's
 * transition is already on when the parts are first restyled (an effect would be a frame late, and
 * they would jump), and false `durationMs` later. `onSettle` hears each mode once its glide has
 * played out. Reduced motion never glides: it is never morphing and settles at once.
 * Docs: https://airflib.com/docs/lib#use-morphing
 */
"use client";

import { useEffect, useRef, useState } from "react";

import { useStableCallback } from "./use-stable-callback";

interface UseMorphingOptions {
  durationMs: number;
  reducedMotion: boolean;
  onSettle?: ((mode: boolean) => void) | undefined;
}

export function useMorphing(
  mode: boolean,
  { durationMs, reducedMotion, onSettle }: UseMorphingOptions,
): boolean {
  const [settledMode, setSettledMode] = useState(mode);
  const morphing = !reducedMotion && settledMode !== mode;
  // One identity, so a new callback each render never restarts the glide's timer.
  const settle = useStableCallback((settled: boolean) => {
    onSettle?.(settled);
  });

  useEffect(() => {
    if (!morphing) return;
    const timer = window.setTimeout(() => {
      setSettledMode(mode);
      settle(mode);
    }, durationMs);
    return () => {
      window.clearTimeout(timer);
    };
  }, [morphing, mode, durationMs, settle]);

  // Without a glide it settles the moment the mode changes.
  const lastMode = useRef(mode);
  useEffect(() => {
    if (lastMode.current === mode) return;
    lastMode.current = mode;
    if (reducedMotion) settle(mode);
  }, [mode, reducedMotion, settle]);

  return morphing;
}

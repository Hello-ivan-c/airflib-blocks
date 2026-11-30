/**
 * useReducedMotion: true when the visitor asked the system to reduce motion.
 * Blocks use it to swap movement for a fade, never to remove the feature.
 * Docs: https://airflib.com/docs/lib#use-reduced-motion
 */
"use client";

import { useSyncExternalStore } from "react";

const QUERY = "(prefers-reduced-motion: reduce)";

export function useReducedMotion(): boolean {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}

function subscribe(onChange: () => void): () => void {
  const media = window.matchMedia(QUERY);
  media.addEventListener("change", onChange);
  return () => {
    media.removeEventListener("change", onChange);
  };
}

function getSnapshot(): boolean {
  return window.matchMedia(QUERY).matches;
}

// The server cannot know the preference. Rendering full motion first matches
// what the browser shows before hydration, so there is no mismatch.
function getServerSnapshot(): boolean {
  return false;
}

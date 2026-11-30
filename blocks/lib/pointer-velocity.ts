/**
 * usePointerVelocity: release speed of a drag, in px/ms, over its last moments. Never from the
 * last two samples alone: Safari hands moves over in bunches a millisecond apart, and two such
 * samples read as a speed no finger has. Call `begin` on press and `sample` on every move; read
 * `velocity` on release.
 * Docs: https://airflib.com/docs/lib#pointer-velocity
 */
"use client";

import { useCallback, useRef } from "react";

/** A last sample older than this (ms) means the pointer had stopped. */
const STALE_MS = 80;
/** The speed is the travel over this long (ms) before the release. */
const WINDOW_MS = 64;
/** Samples nearer than this (ms) are one moment: a frame at 120 Hz. */
const FRAME_MS = 8;

export interface PointerSample {
  clientX: number;
  clientY: number;
  timeStamp: number;
}

export function usePointerVelocity() {
  const recent = useRef<{ x: number; y: number; time: number }[]>([]);
  const velocity = useRef({ x: 0, y: 0 });

  const begin = useCallback((event: PointerSample) => {
    recent.current = [{ x: event.clientX, y: event.clientY, time: event.timeStamp }];
    velocity.current = { x: 0, y: 0 };
  }, []);

  const sample = useCallback((event: PointerSample) => {
    const now = { x: event.clientX, y: event.clientY, time: event.timeStamp };
    // What is older than the window has no say, but one sample always stays to measure from.
    const kept = recent.current.filter((past) => now.time - past.time <= WINDOW_MS);
    const from = kept[0] ?? recent.current.at(-1) ?? now;
    const elapsed = Math.max(now.time - from.time, FRAME_MS);
    velocity.current = { x: (now.x - from.x) / elapsed, y: (now.y - from.y) / elapsed };
    recent.current = [...kept, now];
  }, []);

  /** Call on release: a pointer that rested before lifting carries no speed. */
  const release = useCallback((event: PointerSample) => {
    const last = recent.current.at(-1);
    if (last && event.timeStamp - last.time > STALE_MS) velocity.current = { x: 0, y: 0 };
  }, []);

  return { velocity, begin, sample, release };
}

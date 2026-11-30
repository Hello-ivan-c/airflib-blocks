/**
 * useOpenings: whether it is just opening or just closing, and a count that moves on for each fresh
 * opening. Key a part by the count to give it a fresh entrance for the next opening: it is mounted
 * once a closing has played out, while closed and unseen, so opening itself renders nothing new;
 * an opening that cuts a closing short gets its fresh part at once. Play opening and closing motion
 * only while `moving` says so, so any other change while open or closed (a switch of look) never
 * replays them. Every opening plays in, however soon after the last closing it comes.
 * Docs: https://airflib.com/docs/lib#use-openings
 */
"use client";

import { useEffect, useState } from "react";

/** Long enough for an opening or a closing to play out. */
const MOVING_MS = 450;

type Moving = "in" | "out" | null;

interface Openings {
  open: boolean;
  moving: Moving;
  /** Moves on at every opening and closing, so a late timer from an older one changes nothing. */
  turn: number;
  count: number;
}

export function useOpenings(
  open: boolean,
  movingMs = MOVING_MS,
): { count: number; moving: Moving } {
  // A first render already closed has not closed: nothing plays out.
  const [state, setState] = useState<Openings>({ open, moving: null, turn: 0, count: 0 });
  // Derived during render, as React recommends for state that follows a prop: the direction comes
  // from the change itself, so an opening is an opening even while the last closing still plays.
  if (state.open !== open) {
    const cutsClosingShort = open && state.moving === "out";
    setState({
      open,
      moving: open ? "in" : "out",
      turn: state.turn + 1,
      count: cutsClosingShort ? state.count + 1 : state.count,
    });
  }

  const { turn, moving } = state;
  useEffect(() => {
    if (moving === null) return;
    const timer = window.setTimeout(() => {
      setState((current) =>
        current.turn === turn
          ? {
              ...current,
              moving: null,
              // A closing has played out: the next opening gets a fresh part, mounted now unseen.
              count: current.open ? current.count : current.count + 1,
            }
          : current,
      );
    }, movingMs);
    return () => {
      window.clearTimeout(timer);
    };
  }, [turn, moving, movingMs]);

  return { count: state.count, moving: state.moving };
}

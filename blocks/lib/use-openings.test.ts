import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { useOpenings } from "./use-openings";

const MOVING_MS = 450;

describe("useOpenings", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("plays nothing for a first render already closed", () => {
    const { result } = renderHook(() => useOpenings(false, MOVING_MS));
    expect(result.current).toEqual({ count: 0, moving: null });
  });

  it("opens, rests, closes, and gives the next opening a fresh part", () => {
    const { result, rerender } = renderHook(({ open }) => useOpenings(open, MOVING_MS), {
      initialProps: { open: false },
    });
    rerender({ open: true });
    expect(result.current.moving).toBe("in");
    act(() => {
      vi.advanceTimersByTime(MOVING_MS);
    });
    expect(result.current.moving).toBeNull();

    rerender({ open: false });
    expect(result.current.moving).toBe("out");
    act(() => {
      vi.advanceTimersByTime(MOVING_MS);
    });
    expect(result.current).toEqual({ count: 1, moving: null });
  });

  it("plays in when reopened while the last closing still plays, with a fresh part", () => {
    const { result, rerender } = renderHook(({ open }) => useOpenings(open, MOVING_MS), {
      initialProps: { open: true },
    });
    rerender({ open: false });
    act(() => {
      vi.advanceTimersByTime(MOVING_MS / 3);
    });
    rerender({ open: true });
    expect(result.current).toEqual({ count: 1, moving: "in" });

    // The cut-short closing's timer never ends the new opening early.
    act(() => {
      vi.advanceTimersByTime(MOVING_MS - 1);
    });
    expect(result.current.moving).toBe("in");
    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(result.current).toEqual({ count: 1, moving: null });
  });
});

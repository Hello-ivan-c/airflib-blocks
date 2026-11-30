import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { useCardDeparture } from "./use-card-departure";

describe("useCardDeparture", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("walks a thrown card through leave and enter, then rests fully opaque", () => {
    const { result } = renderHook(() =>
      useCardDeparture({ loop: false, reducedMotion: false }),
    );

    act(() => {
      result.current.start("a");
    });
    expect(result.current.phase).toBe("leave");

    act(() => {
      result.current.exited();
    });
    expect(result.current.phase).toBe("enter");

    act(() => {
      vi.advanceTimersByTime(1000);
    });
    expect(result.current.phase).toBeNull();
    expect(result.current.fade.get()).toBe(1);
    expect(result.current.swell.get()).toBe(1);
  });

  it("a swipe while the previous card is still fading in never leaves anything translucent", () => {
    const { result } = renderHook(() =>
      useCardDeparture({ loop: false, reducedMotion: false }),
    );

    act(() => {
      result.current.start("a");
      result.current.exited();
    });
    // The next card is thrown before "a" has finished fading in.
    act(() => {
      vi.advanceTimersByTime(80);
      result.current.start("b");
    });
    expect(result.current.id).toBe("b");
    expect(result.current.fade.get()).toBe(1);

    act(() => {
      result.current.exited();
      vi.advanceTimersByTime(1000);
    });
    expect(result.current.id).toBeNull();
    expect(result.current.fade.get()).toBe(1);
    expect(result.current.swell.get()).toBe(1);
  });
});

import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { useEased } from "./use-eased";

const DURATION_MS = 300;
/** A frame's time may lie this far before the moment its callback was asked for. */
const FRAME_LAG_MS = 30;

describe("useEased", () => {
  let frames: FrameRequestCallback[] = [];
  /** Runs the waiting frame as a browser would, stamped with the time the frame began. */
  const frameAt = (time: number) => {
    const waiting = frames;
    frames = [];
    act(() => {
      for (const callback of waiting) callback(time);
    });
  };

  beforeEach(() => {
    frames = [];
    vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) =>
      frames.push(callback),
    );
    vi.stubGlobal("cancelAnimationFrame", () => {
      frames = [];
    });
  });
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("eases to a new target and lands on it exactly", () => {
    const { result, rerender } = renderHook(
      ({ target }) => useEased(target, DURATION_MS),
      {
        initialProps: { target: 20 },
      },
    );
    rerender({ target: 50 });
    frameAt(1000);
    frameAt(1000 + DURATION_MS / 2);
    expect(result.current).toBeGreaterThan(20);
    expect(result.current).toBeLessThan(50);
    frameAt(1000 + DURATION_MS);
    expect(result.current).toBe(50);
  });

  it("never steps away from the target, though a frame began before the change", () => {
    const now = vi.spyOn(performance, "now");
    const { result, rerender } = renderHook(
      ({ target }) => useEased(target, DURATION_MS),
      {
        initialProps: { target: 20 },
      },
    );
    // A handle dragged upwards: a new target each frame, each frame stamped before the change.
    for (let target = 21; target <= 40; target += 1) {
      now.mockReturnValue(target * FRAME_LAG_MS);
      rerender({ target });
      frameAt(target * FRAME_LAG_MS - FRAME_LAG_MS);
      expect(result.current).toBeGreaterThanOrEqual(20);
    }
  });
});

import { renderHook } from "@testing-library/react";
import type { ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";

import { SoundContext, type SoundPlayer, useSound } from "./use-sound";

function withPlayer(player: SoundPlayer | null) {
  return function Wrapper({ children }: { children: ReactNode }) {
    return <SoundContext.Provider value={player}>{children}</SoundContext.Provider>;
  };
}

describe("useSound", () => {
  it("ships silent: the place for a customer's own sound does nothing", () => {
    const { result } = renderHook(() => useSound("tap"));
    expect(() => {
      result.current();
    }).not.toThrow();
  });

  it("plays through the player above it, hook options first and runtime options over them", () => {
    const player = { play: vi.fn(), warm: vi.fn() };
    const { result } = renderHook(() => useSound("scrub", { fill: 0.2, gain: 0.5 }), {
      wrapper: withPlayer(player),
    });
    expect(player.warm).toHaveBeenCalledTimes(1);
    result.current({ fill: 0.9 });
    expect(player.play).toHaveBeenCalledWith("scrub", { fill: 0.9, gain: 0.5 });
  });

  it("places a sound left or right, so a run of them can travel", () => {
    const player = { play: vi.fn(), warm: vi.fn() };
    const { result } = renderHook(() => useSound("tap", { pan: -0.5 }), {
      wrapper: withPlayer(player),
    });
    result.current();
    expect(player.play).toHaveBeenCalledWith("tap", { pan: -0.5 });
    result.current({ pan: 1 });
    expect(player.play).toHaveBeenLastCalledWith("tap", { pan: 1 });
  });

  it("stays silent where sound is switched off", () => {
    const { result } = renderHook(() => useSound("tap"), { wrapper: withPlayer(null) });
    expect(() => {
      result.current();
    }).not.toThrow();
  });
});

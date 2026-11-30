import { act, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { DiceGlyph } from "./dice-glyph";

/** Long enough for a roll and its rocking to settle. */
const SETTLE_MS = 2000;
/** A busy page at about 30 fps. */
const SLOW_FRAME_MS = 32;

function turnOf(container: HTMLElement): number {
  const transform = container.querySelector("g")?.getAttribute("transform") ?? "";
  return Number(/rotate\(([-\d.]+)/.exec(transform)?.[1] ?? Number.NaN);
}

describe("DiceGlyph", () => {
  beforeEach(() => {
    vi.useFakeTimers({
      toFake: [
        "requestAnimationFrame",
        "cancelAnimationFrame",
        "performance",
        "setTimeout",
      ],
    });
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("rests still until rolled", () => {
    const { container } = render(<DiceGlyph prefix="test" rolls={0} />);

    expect(turnOf(container)).toBe(0);
  });

  it("tips over a quarter turn on every roll, not only the first", () => {
    const { container, rerender } = render(<DiceGlyph prefix="test" rolls={0} />);

    for (let roll = 1; roll <= 3; roll += 1) {
      rerender(<DiceGlyph prefix="test" rolls={roll} />);
      act(() => {
        vi.advanceTimersByTime(SETTLE_MS);
      });
      expect(turnOf(container)).toBe((roll * 90) % 360);
    }
  });

  it("rolls over and settles the same on a slow page, a frame every 32ms", () => {
    const { container, rerender } = render(<DiceGlyph prefix="test" rolls={0} />);

    for (let roll = 1; roll <= 2; roll += 1) {
      rerender(<DiceGlyph prefix="test" rolls={roll} />);
      for (let frame = 0; frame < SETTLE_MS / SLOW_FRAME_MS; frame += 1) {
        act(() => {
          vi.advanceTimersByTime(SLOW_FRAME_MS);
        });
      }
      expect(turnOf(container)).toBe(roll * 90);
    }
  });
});

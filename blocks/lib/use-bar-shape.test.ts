import { describe, expect, it } from "vitest";

import { barShape } from "./use-bar-shape";

describe("barShape", () => {
  it("is two whole lines for an open bar, or with no bar at all", () => {
    const whole = { pill: false, linePx: undefined, waist: 1 };

    expect(barShape(113, 56.5)).toEqual(whole);
    expect(barShape(0, 56.5)).toEqual(whole);
  });

  it("is one line with no waist once the bar is the pill", () => {
    expect(barShape(56, 56.5)).toEqual({ pill: true, linePx: 56.5, waist: 0 });
  });

  it("is the bar's own two lines before half way, and one as tall as it after", () => {
    const early = barShape(99, 56.5);
    const late = barShape(69, 56.5);

    expect([early.pill, early.linePx]).toEqual([false, 49.5]);
    expect(early.waist).toBeCloseTo(0.752, 2);
    expect([late.pill, late.linePx]).toEqual([true, 69]);
    expect(late.waist).toBeCloseTo(0.221, 2);
  });
});

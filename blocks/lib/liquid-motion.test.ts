import { describe, expect, it } from "vitest";

import { createWobble } from "./liquid-motion";
import { type GlassPane, paneDistance } from "./liquid-shape";

const FRAME = 16;
const pane = (x: number, y = 0): GlassPane => ({
  x,
  y,
  width: 40,
  height: 40,
  radius: 20,
});

/** Moves a pane 30 px a frame along (dx, dy), ten frames; returns the time reached. */
function fling(
  wobble: ReturnType<typeof createWobble>,
  element: HTMLElement,
  dx: number,
  dy: number,
) {
  let time = 0;
  let drawn = pane(0);
  for (let step = 1; step <= 10; step++) {
    time += FRAME;
    [drawn = pane(0)] = wobble.step(
      [pane(step * dx, step * dy)],
      [element],
      time,
      1,
      new Set(),
    ).panes;
  }
  return { time, drawn };
}

describe("createWobble", () => {
  it("keeps a pane where it is and stretches its glass along the way it moves, at any angle", () => {
    const { drawn } = fling(createWobble(), document.createElement("div"), 30, 30);

    expect(drawn.x).toBe(300);
    expect(drawn.width).toBe(40);
    expect(drawn.stretch?.amount).toBeGreaterThan(0.05);
    expect(drawn.stretch?.x).toBeCloseTo(Math.SQRT1_2);
    expect(drawn.stretch?.y).toBeCloseTo(Math.SQRT1_2);
  });

  it("springs back past its shape into a squash when it stops, then rests", () => {
    const wobble = createWobble();
    const element = document.createElement("div");
    let { time } = fling(wobble, element, 30, 0);
    const amounts: number[] = [];
    let moving = true;
    for (let frame = 0; frame < 300 && moving; frame++) {
      time += FRAME;
      const result = wobble.step([pane(300)], [element], time, 1, new Set());
      amounts.push(result.panes[0]?.stretch?.amount ?? 0);
      moving = result.moving;
    }

    expect(Math.min(...amounts)).toBeLessThan(0);
    expect(moving).toBe(false);
  });

  it("is rigid at no elasticity", () => {
    const wobble = createWobble();
    const element = document.createElement("div");
    wobble.step([pane(0)], [element], FRAME, 0, new Set());
    expect(wobble.step([pane(200)], [element], FRAME * 2, 0, new Set()).panes[0]).toEqual(
      pane(200),
    );
  });

  it("draws a stretched pane longer along its stretch and thinner across it", () => {
    const stretched: GlassPane = { ...pane(0), stretch: { x: 1, y: 0, amount: 0.3 } };

    // 4 px past the right edge is inside once stretched by 30%; 2 px in from the top is not.
    expect(paneDistance(44, 20, stretched)).toBeLessThan(0);
    expect(paneDistance(20, 2, stretched)).toBeGreaterThan(0);
  });

  it("swells a pressed pane evenly on every side", () => {
    const wobble = createWobble();
    const element = document.createElement("div");
    const held = new Set([element]);
    let drawn = pane(0);
    for (let frame = 1; frame <= 40; frame++) {
      [drawn = pane(0)] = wobble.step([pane(0)], [element], frame * FRAME, 1, held).panes;
    }

    expect(drawn.width).toBeGreaterThan(40);
    expect(drawn.height).toBeCloseTo(drawn.width);
    expect(drawn.x + drawn.width / 2).toBeCloseTo(20);
  });
});

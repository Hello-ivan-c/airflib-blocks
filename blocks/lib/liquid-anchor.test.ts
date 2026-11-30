import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";

import { pinPicture } from "./liquid-anchor";

class Rect {
  constructor(
    readonly x = 0,
    readonly y = 0,
    readonly width = 0,
    readonly height = 0,
  ) {}
}

beforeAll(() => {
  vi.stubGlobal("DOMRect", Rect);
});

afterEach(() => {
  document.body.replaceChildren();
});

function backdrop() {
  const element = document.createElement("div");
  document.body.append(element);
  const box = vi.spyOn(element, "getBoundingClientRect");
  const at = (x: number, y: number, width = 360, height = 400) => {
    box.mockReturnValue(new DOMRect(x, y, width, height));
  };
  at(268, 157);
  return { element, at, pin: pinPicture(element, new DOMRect(100, 50, 700, 600)) };
}

describe("pinPicture", () => {
  it("rests where it was taken", () => {
    const { pin } = backdrop();

    expect(pin.follow()).toMatchObject({ moved: false, rect: { x: 100, y: 50 } });
  });

  it("moves with what it pictures, and back, as a panel folds beside it", () => {
    const { at, pin } = backdrop();
    at(460, 157);

    expect(pin.follow()).toMatchObject({ moved: true, rect: { x: 292, y: 50 } });
    expect(pin.follow().moved).toBe(false);

    at(268, 157);
    expect(pin.follow()).toMatchObject({ moved: true, rect: { x: 100, y: 50 } });
  });

  it("scales with a zoom", () => {
    const { at, pin } = backdrop();
    at(268, 157, 180, 200);

    expect(pin.follow().rect).toMatchObject({ x: 184, width: 350, height: 300 });
  });

  it("keeps its size when the box is only laid out anew", () => {
    const { at, pin } = backdrop();
    at(268, 157, 500, 400);

    expect(pin.follow().rect).toMatchObject({ x: 100, width: 700, height: 600 });
  });

  it("stays on the page when what it was pinned to is gone", () => {
    const { element, pin } = backdrop();
    element.remove();

    expect(pin.follow()).toMatchObject({ moved: false, rect: { x: 100, y: 50 } });
  });
});

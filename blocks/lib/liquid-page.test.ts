import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";

import { backdropOf } from "./liquid-page";

class Rect {
  readonly left: number;
  readonly top: number;
  readonly right: number;
  readonly bottom: number;

  constructor(
    readonly x = 0,
    readonly y = 0,
    readonly width = 0,
    readonly height = 0,
  ) {
    this.left = x;
    this.top = y;
    this.right = x + width;
    this.bottom = y + height;
  }
}

beforeAll(() => {
  vi.stubGlobal("DOMRect", Rect);
});

afterEach(() => {
  document.body.replaceChildren();
});

/** A phone's panel, 378 wide, holding a sheet of glass 524 wide. */
function phone(overflow: string) {
  const panel = document.createElement("div");
  panel.style.backgroundColor = "rgb(236, 236, 236)";
  panel.style.overflowX = overflow;
  panel.style.overflowY = overflow;
  const glass = document.createElement("div");
  panel.append(glass);
  document.body.append(panel);
  vi.spyOn(panel, "getBoundingClientRect").mockReturnValue(new DOMRect(12, 12, 378, 357));
  vi.spyOn(glass, "getBoundingClientRect").mockReturnValue(new DOMRect(-61, 6, 524, 564));
  return { panel, glass };
}

describe("backdropOf", () => {
  it("takes the panel that cuts the glass, never the page behind it", () => {
    const { panel, glass } = phone("hidden");

    expect(backdropOf(glass)).toBe(panel);
  });

  it("takes the page where the glass truly reaches past the panel", () => {
    const { glass } = phone("visible");

    expect(backdropOf(glass)).toBe(document.body);
  });
});

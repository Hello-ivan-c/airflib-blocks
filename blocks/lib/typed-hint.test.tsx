import { act, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { TypedHint } from "./typed-hint";

// The clock by which the hint types: a letter every 90ms, after 450ms to settle.
const hint = (active: boolean) => (
  <TypedHint prefix="x" separator=" – " lines={["Barcelona"]} active={active} />
);
const tick = (ms: number) => {
  act(() => {
    vi.advanceTimersByTime(ms);
  });
};

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal("matchMedia", () => ({
    matches: false,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  }));
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("TypedHint", () => {
  it("rests with its words whole, then types them from the first letter", () => {
    const { container, rerender } = render(hint(false));
    const shown = () => container.querySelector(".x__hint");

    expect(shown()).toBeNull();
    rerender(hint(true));
    tick(300);
    expect(shown()).toBeNull();
    for (let step = 0; step < 12; step += 1) tick(90);
    const words = shown()?.textContent ?? "";
    expect(words.length).toBeGreaterThan(" – Ba".length);

    rerender(hint(false));
    tick(2000);
    expect(shown()?.textContent).toBe(words);
    expect(shown()).toHaveAttribute("data-rest");

    rerender(hint(true));
    expect(shown()).toBeNull();
    for (let step = 0; step < 7; step += 1) tick(90);
    expect(shown()?.textContent).toMatch(/^ – Ba?$/);
  });
});

import { renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { usePressSpring } from "./use-press-spring";

const FRAME_MS = 16;
/** Long enough for any press or shove here to have come to rest. */
const SETTLED_MS = 3000;

/** The hook on an element in the page, and the scale it has written to it (1 at rest). */
function pressable(sunk?: number) {
  const element = document.createElement("button");
  document.body.append(element);
  const { result } = renderHook(() => usePressSpring({ current: element }, sunk));
  const scale = () => Number(element.style.getPropertyValue("scale") || 1);
  return { spring: result.current, element, scale };
}

/** The largest and smallest scale seen while `ms` pass, a frame at a time. */
function watch(scale: () => number, ms: number) {
  const seen = [scale()];
  for (let passed = 0; passed < ms; passed += FRAME_MS) {
    vi.advanceTimersByTime(FRAME_MS);
    seen.push(scale());
  }
  return { highest: Math.max(...seen), lowest: Math.min(...seen) };
}

beforeEach(() => {
  vi.useFakeTimers({
    toFake: ["requestAnimationFrame", "cancelAnimationFrame", "performance"],
  });
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  document.body.replaceChildren();
});

describe("usePressSpring", () => {
  it("sinks under a press as deep as it is told, and no deeper", () => {
    const small = pressable();
    const wide = pressable(0.96);

    small.spring.press();
    wide.spring.press();
    vi.advanceTimersByTime(SETTLED_MS);

    expect(small.scale()).toBeCloseTo(0.82, 2);
    expect(wide.scale()).toBeCloseTo(0.96, 2);
  });

  it("let go, rises past its size and comes to rest with nothing left on the element", () => {
    const { spring, element, scale } = pressable();
    spring.press();
    vi.advanceTimersByTime(SETTLED_MS);

    spring.release(1);

    expect(watch(scale, SETTLED_MS).highest).toBeGreaterThan(1);
    expect(element.style.getPropertyValue("scale")).toBe("");
  });

  it("nudged out, swells with no finger and settles back", () => {
    const { spring, element, scale } = pressable();

    spring.nudge(0.04);

    const { highest } = watch(scale, SETTLED_MS);
    expect(highest).toBeGreaterThan(1.02);
    expect(highest).toBeLessThan(1.08);
    expect(element.style.getPropertyValue("scale")).toBe("");
  });

  it("nudged in, gives as if struck and settles back", () => {
    const { spring, element, scale } = pressable();

    spring.nudge(-0.04);

    expect(watch(scale, SETTLED_MS).lowest).toBeLessThan(0.98);
    expect(element.style.getPropertyValue("scale")).toBe("");
  });

  it("keeps still under reduced motion", () => {
    vi.stubGlobal("matchMedia", (query: string) => ({
      matches: query.includes("reduce"),
      media: query,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
    }));
    const { spring, scale } = pressable();

    spring.press();
    spring.nudge(0.04);

    expect(watch(scale, SETTLED_MS)).toEqual({ highest: 1, lowest: 1 });
  });
});

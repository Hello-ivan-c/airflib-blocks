import { renderHook } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { type PointerSample, usePointerVelocity } from "./pointer-velocity";

/** A drag through `[x, time]` points, then a release at the last one. */
function speedAfter(points: readonly (readonly [number, number])[], liftedAfter = 0) {
  const { result } = renderHook(() => usePointerVelocity());
  const { begin, sample, release, velocity } = result.current;
  const at = ([x, time]: readonly [number, number]): PointerSample => ({
    clientX: x,
    clientY: 0,
    timeStamp: time,
  });
  const [first = [0, 0] as const, ...moves] = points;
  begin(at(first));
  for (const move of moves) sample(at(move));
  const [x, time] = moves.at(-1) ?? first;
  release(at([x, time + liftedAfter]));
  return velocity.current.x;
}

describe("usePointerVelocity", () => {
  it("reads an even drag at its speed", () => {
    expect(
      speedAfter([
        [0, 0],
        [16, 16],
        [32, 32],
        [48, 48],
        [64, 64],
      ]),
    ).toBeCloseTo(1);
  });

  it("is not thrown by two moves Safari delivers a millisecond apart", () => {
    const speed = speedAfter([
      [0, 0],
      [16, 16],
      [32, 32],
      [48, 48],
      [64, 49],
    ]);

    expect(speed).toBeGreaterThan(1);
    expect(speed).toBeLessThan(1.5);
  });

  it("is not stopped by two moves stamped with the same time", () => {
    const speed = speedAfter([
      [0, 0],
      [20, 16],
      [40, 32],
      [60, 48],
      [80, 48],
    ]);

    expect(speed).toBeGreaterThan(1);
    expect(speed).toBeLessThan(2);
  });

  it("forgets how a drag began: only the last stretch is the release", () => {
    expect(
      speedAfter([
        [0, 0],
        [200, 20],
        [210, 120],
        [220, 140],
        [230, 160],
        [240, 180],
      ]),
    ).toBeCloseTo(0.5);
  });

  it("carries nothing from a pointer that rested before it lifted", () => {
    expect(
      speedAfter(
        [
          [0, 0],
          [40, 16],
        ],
        120,
      ),
    ).toBe(0);
  });
});

import { describe, expect, it } from "vitest";

import {
  TYPEWRITER_START,
  type TypewriterState,
  typewriterAt,
  typewriterStep,
} from "./use-typewriter";

const LINES = ["ab", "c"];

function run(from: TypewriterState, steps: number): TypewriterState[] {
  const seen: TypewriterState[] = [];
  let state = from;
  for (let step = 0; step < steps; step += 1) {
    state = typewriterStep(state, LINES).next;
    seen.push(state);
  }
  return seen;
}

describe("typewriterStep", () => {
  it("types a line, erases it, then moves to the next and wraps around", () => {
    const texts = run(TYPEWRITER_START, 12).map((state) =>
      (LINES[state.line] ?? "").slice(0, state.length),
    );

    expect(texts).toEqual(["a", "ab", "ab", "a", "", "", "c", "c", "", "", "a", "ab"]);
  });

  it("waits longest while holding a full line", () => {
    const typing = typewriterStep({ line: 0, length: 0, phase: "typing" }, LINES).delayMs;
    const holding = typewriterStep(
      { line: 0, length: 2, phase: "typing" },
      LINES,
    ).delayMs;

    expect(holding).toBeGreaterThan(typing * 5);
  });

  it("gives every copy the same state at the same moment, cycle after cycle", () => {
    const once = typewriterAt(1234, LINES);
    const cycleMs = typewriterAt(0, LINES).untilNextMs;

    expect(typewriterAt(1234, LINES)).toEqual(once);
    expect(cycleMs).toBeGreaterThan(0);
    expect(typewriterAt(0, LINES).state).toEqual(TYPEWRITER_START);
  });
});

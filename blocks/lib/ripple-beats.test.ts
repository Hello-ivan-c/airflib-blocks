import { describe, expect, it } from "vitest";

import { type Direction, beatsAt } from "./ripple-beats";

const GATHER_MS = 1400;
const WAVE_MS = 1000;
const GATHERED_MS = 2000;
/** One frame at 120 Hz: no beat may jump further than this in one. */
const FRAME_MS = 1000 / 120;
const LARGEST_STEP = 0.12;
const NEARLY_FULL = 0.85;

function wave(sinceLaunch: number, direction: Direction) {
  return beatsAt({
    sinceGather: GATHERED_MS,
    gatherMs: GATHER_MS,
    sinceLaunch,
    waveMs: WAVE_MS,
    direction,
  });
}

describe("beatsAt", () => {
  it("gathers from nothing, slowly, closing on full strength without reaching it", () => {
    const at = (sinceGather: number) =>
      beatsAt({
        sinceGather,
        gatherMs: GATHER_MS,
        sinceLaunch: undefined,
        waveMs: WAVE_MS,
        direction: "out",
      });
    expect(at(0).pull).toBe(0);
    // Slow to start: the first fifth of the build is worth far less than a fifth of the pull.
    expect(at(GATHER_MS / 5).pull).toBeLessThan(0.1);
    expect(at(GATHER_MS * 2).pull).toBeGreaterThan(NEARLY_FULL);
    expect(at(GATHER_MS * 2).pull).toBeLessThan(1);
    expect(at(GATHER_MS).launched).toBe(false);
  });

  it("ends at rest whichever way the front runs", () => {
    for (const direction of ["out", "in"] as const) {
      const end = wave(WAVE_MS, direction);
      expect(end.pull).toBeCloseTo(0);
      expect(end.swell).toBe(0);
      expect(end.haze).toBe(0);
      expect(end.front).toBeCloseTo(1);
    }
  });

  it("lets the pull go as the front leaves, but tightens it while the front comes in", () => {
    const early = WAVE_MS / 16;
    expect(wave(early, "out").pull).toBeLessThan(wave(0, "out").pull);
    expect(wave(early, "in").pull).toBeGreaterThan(wave(0, "in").pull);
  });

  it("never jumps from one frame to the next", () => {
    for (const direction of ["out", "in"] as const) {
      let before = wave(0, direction);
      for (let at = FRAME_MS; at <= WAVE_MS; at += FRAME_MS) {
        const now = wave(at, direction);
        expect(Math.abs(now.pull - before.pull)).toBeLessThan(LARGEST_STEP);
        expect(Math.abs(now.swell - before.swell)).toBeLessThan(LARGEST_STEP);
        expect(Math.abs(now.haze - before.haze)).toBeLessThan(LARGEST_STEP);
        expect(now.front).toBeGreaterThanOrEqual(before.front);
        before = now;
      }
    }
  });
});

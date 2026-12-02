import { describe, expect, it } from "vitest";

import { bodyFog, fogMotion, stepFog } from "./face-body";
import { FACE_EMOTIONS } from "./face-emotions";
import { livePose } from "./face-life";

const FRAME_S = 1 / 60;
const QUIET = { time: 0, speaking: 0, sinceChange: Infinity, still: false };

describe("face body", () => {
  const SPAN = 130;

  it("carries the mood: tall when excited, low and wide when sad, each in its own colour", () => {
    const excited = bodyFog(FACE_EMOTIONS.excited, SPAN);
    const sad = bodyFog(FACE_EMOTIONS.sad, SPAN);

    expect(excited.radii[1]).toBeGreaterThan(sad.radii[1]);
    expect(excited.radii[0]).toBeLessThan(sad.radii[0]);
    expect(excited.color).not.toEqual(sad.color);
    expect(Math.max(...sad.color)).toBeLessThanOrEqual(1);
  });

  it("gives the fog inside the mood too: it churns fast when angry, and sinks and stills when sad", () => {
    const angry = FACE_EMOTIONS.angry;
    const sad = FACE_EMOTIONS.sad;

    expect(angry.fogStir).toBeGreaterThan(sad.fogStir);
    expect(bodyFog(sad, SPAN).coreDrop).toBeGreaterThan(bodyFog(angry, SPAN).coreDrop);
    expect(bodyFog(sad, SPAN).core).toBeLessThan(bodyFog(angry, SPAN).core);
    expect(livePose(angry, { ...QUIET, time: 0.4, speaking: 1 }).fogStir).toBeGreaterThan(
      angry.fogStir,
    );
  });

  it("moves the fog as the mood does: up and torn when angry, down and smooth when sad, beating in love", () => {
    expect(FACE_EMOTIONS.angry.fogFlowY).toBeLessThan(0);
    expect(FACE_EMOTIONS.sad.fogFlowY).toBeGreaterThan(0);
    expect(bodyFog(FACE_EMOTIONS.angry, SPAN).rough).toBeGreaterThan(
      bodyFog(FACE_EMOTIONS.sad, SPAN).rough,
    );
    const spreads = [...Array(40).keys()].map(
      (step) => livePose(FACE_EMOTIONS.love, { ...QUIET, time: step / 40 }).fogSpread,
    );

    expect(Math.max(...spreads) - Math.min(...spreads)).toBeGreaterThan(0.04);
  });

  it("stands in the middle of its canvas, and moves by the body's own hops", () => {
    const resting = bodyFog(FACE_EMOTIONS.neutral, SPAN);
    const hopping = bodyFog({ ...FACE_EMOTIONS.neutral, bodyY: -8 }, SPAN);

    expect(resting.middle).toEqual([0.5, 0.5]);
    expect(hopping.middle[1]).toBeCloseTo((SPAN / 2 - 8) / SPAN, 5);
  });

  it("churns at each mood's own pace, and holds still for a face that may not move", () => {
    const excited = fogMotion();
    const sad = fogMotion();
    const still = fogMotion();
    for (let frame = 0; frame < 60; frame += 1) {
      stepFog(excited, FACE_EMOTIONS.excited, SPAN, FRAME_S, false);
      stepFog(sad, FACE_EMOTIONS.sad, SPAN, FRAME_S, false);
      stepFog(still, FACE_EMOTIONS.excited, SPAN, FRAME_S, true);
    }

    expect(excited.churned).toBeCloseTo(FACE_EMOTIONS.excited.fogStir, 5);
    expect(sad.churned).toBeLessThan(excited.churned);
    expect(still.churned).toBe(0);
    expect(stepFog(still, FACE_EMOTIONS.excited, SPAN, FRAME_S, true).wake).toEqual([
      0, 0,
    ]);
  });

  it("hops with the face: a bouncing body leaves the ground and stretches", () => {
    const moments = [...Array(60).keys()].map((step) => step / 30);
    const lives = moments.map((time) =>
      livePose(FACE_EMOTIONS.excited, { ...QUIET, time }),
    );

    expect(Math.min(...lives.map((live) => live.bodyY))).toBeLessThan(-1);
    expect(Math.max(...lives.map((live) => live.bodyTall))).toBeGreaterThan(
      FACE_EMOTIONS.excited.bodyTall,
    );
  });
});

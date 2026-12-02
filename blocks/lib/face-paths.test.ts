import { describe, expect, it } from "vitest";

import { EMOTIONS, FACE_EMOTIONS } from "./face-emotions";
import { livePose } from "./face-life";
import { FACE_PARTS, facePaths } from "./face-paths";
import { followTongue, tongueBody } from "./face-tongue";

const FRAME_S = 1 / 60;
const QUIET = { time: 0, speaking: 0, sinceChange: Infinity, still: false };

/** How many points a path has: its shape may change, its make-up may not. */
function pointCount(d: string): number {
  return d.split(/[MLQZ ]/).filter(Boolean).length;
}

describe("face paths", () => {
  it("draws every emotion with the same shapes, so any two blend", () => {
    const neutral = facePaths(FACE_EMOTIONS.neutral);
    for (const emotion of EMOTIONS) {
      const drawing = facePaths(FACE_EMOTIONS[emotion]);

      expect(pointCount(drawing.mouth)).toBe(pointCount(neutral.mouth));
      expect(pointCount(drawing.leftEye)).toBe(pointCount(neutral.leftEye));
      expect(pointCount(drawing.leftBrow)).toBe(pointCount(neutral.leftBrow));
      expect(drawing.mouth).not.toContain("NaN");
    }
  });

  it("shuts an eye by pressing it flat, the same shape all the way", () => {
    const heights = (path: string) =>
      path
        .split(/[MLZ]/)
        .filter(Boolean)
        .map((pair) => Number(pair.split(" ")[1]));
    const tall = (path: string) =>
      Math.max(...heights(path)) - Math.min(...heights(path));
    const open = facePaths(FACE_EMOTIONS.neutral).leftEye;
    const flat = facePaths(FACE_EMOTIONS.bored).leftEye;

    expect(pointCount(flat)).toBe(pointCount(open));
    expect(tall(open)).toBeGreaterThan(5.5);
    // A shut eye is a line as thick as the mouth's, never nothing.
    expect(tall(flat)).toBeGreaterThan(1.5);
    expect(tall(flat)).toBeLessThan(3.5);
  });

  it("draws no eye as a perfect circle, and no two eyes alike", () => {
    const { leftEye, rightEye } = facePaths(FACE_EMOTIONS.neutral);
    const mirrored = leftEye.replace(
      /(\d+\.\d+) /g,
      (_, x: string) => `${(100 - Number(x)).toFixed(2)} `,
    );

    expect(mirrored).not.toBe(rightEye);
  });

  it("keeps the tongue a mound on the floor: spread low in a wide mouth, never filling a small one", () => {
    const wide = facePaths(FACE_EMOTIONS.excited).tongue;
    const narrow = facePaths(FACE_EMOTIONS.surprised).tongue;
    const small = facePaths(FACE_EMOTIONS.sleepy).tongue;
    const sleepyOpen = FACE_EMOTIONS.sleepy.mouthOpen + FACE_EMOTIONS.sleepy.mouthTop;

    expect(wide.radiusX).toBeGreaterThan(narrow.radiusX);
    expect(wide.radiusY).toBeLessThan(narrow.radiusY);
    expect(small.radiusY).toBeLessThan(sleepyOpen);
  });

  it("lets the tongue lag behind the jaw, then catch it up", () => {
    const shut = facePaths(FACE_EMOTIONS.neutral).tongue;
    const open = facePaths(FACE_EMOTIONS.excited).tongue;
    const body = tongueBody(shut);
    const early = followTongue(body, open, FRAME_S);
    let late = early;
    for (let frame = 0; frame < 600; frame += 1) late = followTongue(body, open, FRAME_S);

    expect(Math.abs(early.y - shut.y)).toBeLessThan(Math.abs(open.y - shut.y) / 2);
    expect(late.y).toBeCloseTo(open.y, 2);
    expect(late.radiusX * late.radiusY).toBeCloseTo(open.radiusX * open.radiusY, 5);
  });
});

describe("face parts", () => {
  it("draws a part your way and leaves the others as they are", () => {
    const squareEye = (): string => "M0 0L1 0L1 1L0 1Z";
    const ours = facePaths(FACE_EMOTIONS.happy);
    const yours = facePaths(FACE_EMOTIONS.happy, { ...FACE_PARTS, eye: squareEye });

    expect(yours.leftEye).toBe("M0 0L1 0L1 1L0 1Z");
    expect(yours.mouth).toBe(ours.mouth);
    expect(yours.leftBrow).toBe(ours.leftBrow);
  });

  it("slants the brows down to the middle in anger and up in sadness", () => {
    // A brow's outline starts at its inner end and reaches its outer end half-way round.
    const heights = (path: string): number[] =>
      path
        .split(/[MLZ]/)
        .filter(Boolean)
        .map((pair) => Number(pair.split(" ")[1]));
    const innerEndOf = (path: string): number => heights(path)[0] ?? 0;
    const outerEndOf = (path: string): number =>
      heights(path)[Math.floor(heights(path).length / 2) - 1] ?? 0;
    const angry = facePaths(FACE_EMOTIONS.angry).leftBrow;
    const sad = facePaths(FACE_EMOTIONS.sad).leftBrow;

    expect(innerEndOf(angry)).toBeGreaterThan(outerEndOf(angry));
    expect(innerEndOf(sad)).toBeLessThan(outerEndOf(sad));
  });
});

describe("face extras", () => {
  const spanOf = (path: string) => {
    const points = path
      .split(/[MLZ]/)
      .filter(Boolean)
      .map((pair) => pair.split(" ").map(Number));
    const across = points.map(([x = 0]) => x);
    const down = points.map(([, y = 0]) => y);
    return (
      Math.max(...across) - Math.min(...across) + (Math.max(...down) - Math.min(...down))
    );
  };

  it("has no tears, light or tongue out on a face that wants none: each has no size", () => {
    const plain = facePaths(FACE_EMOTIONS.neutral);

    expect(spanOf(plain.leftTear)).toBe(0);
    expect(spanOf(plain.lick.shape)).toBe(0);
    expect(plain.sparkles.every((spot) => spot.radius === 0)).toBe(true);
  });

  it("gives crying its tears, adoring its light, silly its tongue and love its hearts", () => {
    expect(
      spanOf(facePaths({ ...FACE_EMOTIONS.crying, tearFall: 0.6 }).leftTear),
    ).toBeGreaterThan(2);
    expect(facePaths(FACE_EMOTIONS.adoring).sparkles[0]?.radius).toBeGreaterThan(1);
    expect(spanOf(facePaths(FACE_EMOTIONS.silly).lick.shape)).toBeGreaterThan(8);
    expect(facePaths(FACE_EMOTIONS.love).leftEye).not.toBe(
      facePaths({ ...FACE_EMOTIONS.love, leftHeart: 0 }).leftEye,
    );
  });

  it("rolls a tear down the face and starts the next", () => {
    const falls = [...Array(40).keys()].map(
      (step) => livePose(FACE_EMOTIONS.crying, { ...QUIET, time: step / 10 }).tearFall,
    );

    expect(Math.max(...falls)).toBeGreaterThan(0.8);
    expect(Math.min(...falls)).toBeLessThan(0.2);
    expect(livePose(FACE_EMOTIONS.happy, { ...QUIET, time: 1.3 }).tearFall).toBe(0);
  });
});

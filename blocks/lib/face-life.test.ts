import { describe, expect, it } from "vitest";

import { EMOTIONS, FACE_EMOTIONS } from "./face-emotions";
import { blinkAt, laughAt, livePose } from "./face-life";
import { faceMotion, stepFace } from "./face-pose";

const FRAME_S = 1 / 60;
const QUIET = { time: 0, speaking: 0, sinceChange: Infinity, still: false };

describe("face life", () => {
  it("keeps a resting face moving", () => {
    const now = livePose(FACE_EMOTIONS.happy, { ...QUIET, time: 1 });
    const later = livePose(FACE_EMOTIONS.happy, { ...QUIET, time: 1.3 });

    expect(later.bodyTall).not.toBeCloseTo(now.bodyTall, 3);
  });

  it("blinks as its expression changes, even one that never blinks by itself", () => {
    const changing = livePose(FACE_EMOTIONS.annoyed, {
      ...QUIET,
      time: 1,
      sinceChange: 0.11,
    });
    const settled = livePose(FACE_EMOTIONS.annoyed, {
      ...QUIET,
      time: 1,
      sinceChange: 2,
    });

    expect(changing.leftHeight).toBeLessThan(settled.leftHeight / 2);
  });

  it("brings the eyes to a new pose before the mouth", () => {
    const motion = faceMotion(FACE_EMOTIONS.neutral);
    for (let frame = 0; frame < 6; frame += 1) {
      stepFace(motion, FACE_EMOTIONS.joyful, FRAME_S);
    }
    const done = (channel: "leftHeight" | "mouthOpen") =>
      (motion.pose[channel] - FACE_EMOTIONS.neutral[channel]) /
      (FACE_EMOTIONS.joyful[channel] - FACE_EMOTIONS.neutral[channel]);

    expect(done("leftHeight")).toBeGreaterThan(done("mouthOpen"));
  });

  it("laughs in bursts: a laughing mouth is never held open", () => {
    const moments = [...Array(120).keys()].map((step) => step / 40);
    const opens = moments.map(
      (time) => livePose(FACE_EMOTIONS.laughing, { ...QUIET, time }).mouthOpen,
    );

    expect(Math.max(...moments.map(laughAt))).toBeGreaterThan(0.9);
    expect(Math.max(...opens) - Math.min(...opens)).toBeGreaterThan(3);
    expect(livePose(FACE_EMOTIONS.happy, { ...QUIET, time: 0.3 }).mouthOpen).toBe(0);
  });

  it("never resizes the features of a resting face: only a blink touches the eyes", () => {
    const now = livePose(FACE_EMOTIONS.happy, { ...QUIET, time: 1 });
    const later = livePose(FACE_EMOTIONS.happy, { ...QUIET, time: 2.2 });

    expect(later.eyeY).toBe(now.eyeY);
    expect(later.leftHeight).toBe(now.leftHeight);
    expect(later.mouthCurve).toBe(now.mouthCurve);
    expect(later.mouthWidth).toBe(now.mouthWidth);
  });

  it("blinks now and then by pressing the eyes flat, and not eyes already shut", () => {
    const shut = 0.11;

    expect(blinkAt(shut)).toBeCloseTo(1, 1);
    expect(blinkAt(1)).toBe(0);
    expect(
      livePose(FACE_EMOTIONS.neutral, { ...QUIET, time: shut }).leftHeight,
    ).toBeLessThan(0.2);
    expect(livePose(FACE_EMOTIONS.calm, { ...QUIET, time: shut }).leftWidth).toBe(
      FACE_EMOTIONS.calm.leftWidth,
    );
  });

  it("speaks in any emotion, changing the shape of the lips and not only how open they are", () => {
    for (const emotion of EMOTIONS) {
      const spoken = [...Array(120).keys()].map((step) =>
        livePose(FACE_EMOTIONS[emotion], { ...QUIET, time: step / 30, speaking: 1 }),
      );
      const opens = spoken.map((pose) => pose.mouthOpen);
      const widths = spoken.map((pose) => pose.mouthWidth);

      expect(Math.max(...opens)).toBeGreaterThan(4);
      expect(Math.max(...widths) - Math.min(...widths)).toBeGreaterThan(1);
    }
  });

  it("moves the brows with speech, not only the mouth", () => {
    const lifts = [...Array(60).keys()].map(
      (step) =>
        livePose(FACE_EMOTIONS.neutral, { ...QUIET, time: step / 20, speaking: 1 })
          .leftBrowLift,
    );

    expect(Math.max(...lifts) - Math.min(...lifts)).toBeGreaterThan(0.5);
    expect(Math.min(...lifts)).toBeGreaterThanOrEqual(FACE_EMOTIONS.neutral.leftBrowLift);
  });

  it("puts the tongue away for the words", () => {
    const talking = livePose(FACE_EMOTIONS.silly, { ...QUIET, time: 0.4, speaking: 1 });

    expect(FACE_EMOTIONS.silly.tongueOut).toBeGreaterThan(0.5);
    expect(talking.tongueOut).toBe(0);
  });

  it("straightens a wavy mouth while it talks, so an open one stays friendly", () => {
    const talking = livePose(FACE_EMOTIONS.playful, { ...QUIET, time: 0.4, speaking: 1 });

    expect(talking.mouthWave).toBe(0);
    expect(talking.mouthCurve).toBeGreaterThan(FACE_EMOTIONS.playful.mouthCurve);
  });

  it("holds still, mouth open, when it may not move", () => {
    const first = livePose(FACE_EMOTIONS.sad, {
      ...QUIET,
      time: 1,
      speaking: 1,
      still: true,
    });
    const second = livePose(FACE_EMOTIONS.sad, {
      ...QUIET,
      time: 2,
      speaking: 1,
      still: true,
    });

    expect(second).toEqual(first);
    expect(first.mouthOpen).toBeGreaterThan(FACE_EMOTIONS.sad.mouthOpen);
  });
});

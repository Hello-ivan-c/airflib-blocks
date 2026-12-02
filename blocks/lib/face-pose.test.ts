import { describe, expect, it } from "vitest";

import { FACE_EMOTIONS } from "./face-emotions";
import {
  BASE_FACE,
  FACE_CHANNELS,
  faceMotion,
  samePose,
  settleFace,
  stepFace,
} from "./face-pose";

const FRAME_S = 1 / 60;

describe("face pose", () => {
  it("lists every measure of a face, once", () => {
    expect([...FACE_CHANNELS].sort()).toEqual(Object.keys(BASE_FACE).sort());
  });

  it("reaches a new pose and rests there", () => {
    const motion = faceMotion(FACE_EMOTIONS.neutral);
    for (let frame = 0; frame < 600; frame += 1) {
      stepFace(motion, FACE_EMOTIONS.joyful, FRAME_S);
    }

    for (const channel of FACE_CHANNELS) {
      expect(motion.pose[channel]).toBeCloseTo(FACE_EMOTIONS.joyful[channel], 3);
    }
  });

  it("turns towards a new pose from where it is, without a jump", () => {
    const motion = faceMotion(FACE_EMOTIONS.sad);
    stepFace(motion, FACE_EMOTIONS.excited, FRAME_S);
    const before = motion.pose.mouthOpen;
    stepFace(motion, FACE_EMOTIONS.angry, FRAME_S);

    expect(Math.abs(motion.pose.mouthOpen - before)).toBeLessThan(1);
  });

  it("tells an equal pose from a changed one by its measures, not by the object", () => {
    expect(samePose({ ...FACE_EMOTIONS.happy }, FACE_EMOTIONS.happy)).toBe(true);
    expect(samePose({ ...FACE_EMOTIONS.happy, mouthOpen: 3 }, FACE_EMOTIONS.happy)).toBe(
      false,
    );
  });

  it("settles at once when asked", () => {
    const motion = faceMotion(FACE_EMOTIONS.sad);
    settleFace(motion, FACE_EMOTIONS.wink);

    expect(motion.pose).toEqual(FACE_EMOTIONS.wink);
  });
});

import { describe, expect, it } from "vitest";

import { EMOTIONS, FACE_EMOTIONS } from "./face-emotions";
import { actedPose, FACE_GESTURES, gestureAt } from "./face-gestures";

describe("face gestures", () => {
  const moments = [...Array(400).keys()].map((step) => step / 10);

  it("rests most of the time, and now and then makes one of its emotion's gestures", () => {
    for (const emotion of EMOTIONS) {
      const made = moments.map((time) => gestureAt(FACE_GESTURES[emotion], time));
      const acting = made.filter((gesture) => gesture !== undefined);

      expect(acting.length).toBeGreaterThan(0);
      expect(acting.length).toBeLessThan(moments.length / 2);
      expect(new Set(acting).size).toBeGreaterThan(1);
    }
  });

  it("changes where the face is heading, and nothing while it rests", () => {
    const gestures = FACE_GESTURES.happy;
    const acting = moments.find((time) => gestureAt(gestures, time) !== undefined) ?? 0;
    const resting = moments.find((time) => gestureAt(gestures, time) === undefined) ?? 0;

    expect(actedPose(FACE_EMOTIONS.happy, gestures, resting)).toBe(FACE_EMOTIONS.happy);
    expect(actedPose(FACE_EMOTIONS.happy, gestures, acting)).not.toEqual(
      FACE_EMOTIONS.happy,
    );
  });
});

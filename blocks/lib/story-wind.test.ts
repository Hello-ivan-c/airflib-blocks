import { describe, expect, it } from "vitest";

import { storyWind, windKeyframes } from "./story-wind";

const PHOTOS = 3;
const HALF = 0.5;
const LAST = PHOTOS - 1;

/** How full a segment is at the first and the last keyframe. */
function ends(frames: Keyframe[] | null): [unknown, unknown] {
  return [frames?.[0]?.transform, frames?.at(-1)?.transform];
}

describe("storyWind", () => {
  it("on to the next photo, only the segment that was filling runs out", () => {
    const wind = storyWind(0, HALF, 1, PHOTOS);

    expect(ends(windKeyframes(wind, 0))).toEqual(["scaleX(0.5000)", "scaleX(1.0000)"]);
    expect(windKeyframes(wind, 1)).toBeNull();
    expect(windKeyframes(wind, LAST)).toBeNull();
  });

  it("back a photo, one head winds through this segment and then the one before", () => {
    const wind = storyWind(1, HALF, 0, PHOTOS);
    const before = windKeyframes(wind, 0);
    const current = windKeyframes(wind, 1);

    expect(ends(current)).toEqual(["scaleX(0.5000)", "scaleX(0.0000)"]);
    expect(ends(before)).toEqual(["scaleX(1.0000)", "scaleX(0.0000)"]);
    // The segment before stays full until the head has left this one.
    const emptied = current?.findIndex((frame) => frame.transform === "scaleX(0.0000)");
    expect(before?.[(emptied ?? 0) - 1]?.transform).toBe("scaleX(1.0000)");
  });

  it("past the last photo the head runs out to the end and the bar fades: nothing winds back", () => {
    const wind = storyWind(LAST, HALF, 0, PHOTOS);
    const first = windKeyframes(wind, 0);
    const last = windKeyframes(wind, LAST);

    expect(wind.restart).toBe(true);
    expect(ends(first)).toEqual(["scaleX(1.0000)", "scaleX(1.0000)"]);
    expect(ends(last)).toEqual(["scaleX(0.5000)", "scaleX(1.0000)"]);
    expect(first?.[0]?.opacity).toBe(1);
    expect(first?.at(-1)?.opacity).toBe(0);
  });

  it("a photo that ran its time moves on with nothing to wind", () => {
    const wind = storyWind(0, 1, 1, PHOTOS);

    expect(windKeyframes(wind, 0)).toBeNull();
    expect(windKeyframes(wind, 1)).toBeNull();
  });
});

import { describe, expect, it } from "vitest";

import { MELT_DONE_S } from "./mosaic-shader";
import { createMosaicStages, follow, type MosaicMoment } from "./mosaic-stages";

const FRAME_S = 1 / 60;

/** Runs the stages frame by frame for `seconds` from `from`, and returns the last frame's. */
function play(
  stages: ReturnType<typeof createMosaicStages>,
  given: Partial<MosaicMoment>,
  seconds: number,
  from = 0,
) {
  let stage = stages.advance({ ...moment(from), ...given });
  for (let time = from + FRAME_S; time <= from + seconds; time += FRAME_S) {
    stage = stages.advance({ ...moment(time), ...given, passed: FRAME_S, fresh: false });
  }
  return stage;
}

function moment(time: number): MosaicMoment {
  return { time, passed: 0, calm: false, told: undefined, whole: false, fresh: false };
}

describe("follow", () => {
  it("moves toward the target without reaching past it, and lands at once with reduced motion", () => {
    const step = follow(0, 1, FRAME_S, false);

    expect(step).toBeGreaterThan(0);
    expect(step).toBeLessThan(1);
    expect(follow(step, 1, FRAME_S, false)).toBeGreaterThan(step);
    expect(follow(0, 1, FRAME_S, true)).toBe(1);
  });
});

describe("createMosaicStages", () => {
  it("shows no detail and no colour before a picture's colours are known, however far the progress", () => {
    const stage = play(createMosaicStages(), { told: 0.9 }, 5);

    expect(stage.state).toBe("loading");
    expect(stage.progress).toBe(0);
    expect(stage.imaged).toBe(0);
    expect(stage.melt).toBeLessThan(0);
    expect(stage.appear).toBeCloseTo(5, 1);
  });

  it("follows the progress it is told once colours are in, and waits there", () => {
    const stage = play(createMosaicStages(), { told: 0.5, whole: true, fresh: true }, 10);

    expect(stage.state).toBe("loading");
    expect(stage.progress).toBeCloseTo(0.5, 3);
    expect(stage.imaged).toBe(1);
  });

  it("develops an image that arrives all at once instead of popping it in", () => {
    const stages = createMosaicStages();
    const early = play(stages, { whole: true, fresh: true }, 1);

    expect(early.state).toBe("loading");
    expect(early.progress).toBeLessThan(0.6);
  });

  it("untold, creeps most of the way on its own and holds until the image is in", () => {
    const stages = createMosaicStages();
    const waiting = play(stages, { fresh: true }, 30);

    expect(waiting.state).toBe("loading");
    expect(waiting.progress).toBeGreaterThan(0.8);
    expect(waiting.progress).toBeLessThan(0.86);
    expect(play(stages, { whole: true }, 1.5, 30).state).toBe("showing");
  });

  it("forms the picture only once the image is in and the progress told has reached 1, then rests", () => {
    const stages = createMosaicStages();

    expect(play(stages, { told: 1, fresh: true }, 5).state).toBe("loading");
    expect(play(stages, { told: 0.99, whole: true }, 5, 5).state).toBe("loading");

    const forming = play(stages, { told: 1, whole: true }, 1, 10);
    expect(forming.state).toBe("showing");
    expect(forming.melt).toBeGreaterThan(0);
    expect(stages.forming()).toBe(true);
    expect(stages.formed(11, false)).toBe(false);

    expect(play(stages, { told: 1, whole: true }, MELT_DONE_S, 11).state).toBe("rest");
    expect(stages.formed(11 + MELT_DONE_S, false)).toBe(true);
  });

  it("blends a newer picture over the last before the picture may form", () => {
    const stages = createMosaicStages();
    play(stages, { told: 1, fresh: true }, 5);
    const next = stages.advance({ ...moment(5), told: 1, whole: true, fresh: true });

    expect(next.swap).toBe(0);
    expect(next.state).toBe("loading");
    expect(play(stages, { told: 1, whole: true }, 1, 5).swap).toBe(1);
  });

  it("with reduced motion plays nothing out: the picture rests the frame it is in", () => {
    const stages = createMosaicStages();
    const waiting = stages.advance({ ...moment(0), calm: true, told: 0.4 });

    expect(waiting.state).toBe("loading");
    expect(waiting.appear).toBeGreaterThan(1000);
    expect(
      stages.advance({ ...moment(1), calm: true, told: 1, whole: true, fresh: true }),
    ).toMatchObject({ state: "rest", progress: 1, swap: 1, imaged: 1 });
  });

  it("skipped, has formed at once, until it starts over", () => {
    const stages = createMosaicStages();
    stages.skip();

    expect(stages.forming()).toBe(true);
    expect(stages.formed(0, false)).toBe(true);
    stages.startOver();
    expect(stages.formed(0, false)).toBe(false);
  });

  it("starts over as if nothing had come", () => {
    const stages = createMosaicStages();
    play(stages, { whole: true, fresh: true }, 10);
    stages.startOver();

    expect(stages.forming()).toBe(false);
    const first = stages.advance({ ...moment(20), told: 0.5 });
    expect(first).toMatchObject({ state: "loading", progress: 0, appear: 0, imaged: 0 });
  });
});

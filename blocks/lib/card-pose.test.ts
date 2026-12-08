import { describe, expect, it } from "vitest";

import { createCardPose } from "./card-pose";

/** Longer than a throw or a spring home takes. */
const LANDED_MS = 2000;
const THRESHOLD_PX = 48;
const DRAG_PX = 120;

/** A card dragged past its threshold while the deck listens to its pull, then let go of by the deck. */
function heldThenLeft() {
  const pose = createCardPose(() => false);
  const stopListening = pose.pull.on("change", () => undefined);
  pose.follow({ x: -DRAG_PX, y: 0 }, THRESHOLD_PX);
  return { pose, stopListening };
}

function within<T>(promise: Promise<T>, ms: number): Promise<T | "timeout"> {
  return Promise.race([
    promise,
    new Promise<"timeout">((resolve) => {
      setTimeout(() => {
        resolve("timeout");
      }, ms);
    }),
  ]);
}

describe("createCardPose", () => {
  // The deck moves on to the next card's pull at once: nobody listens to this one any more, and
  // Motion stops an animation of a value with no listeners. Waiting on it hung a thrown card.
  it("lands a thrown card once the deck stops listening to its pull", async () => {
    const { pose, stopListening } = heldThenLeft();
    const landed = pose.throwOut({ x: -1, y: 0 });
    stopListening();
    expect(await within(landed, LANDED_MS)).toBeUndefined();
    expect(pose.x.get()).toBe(0);
  });

  it("lands a card sprung home once the deck stops listening to its pull", async () => {
    const { pose, stopListening } = heldThenLeft();
    const landed = pose.springHome();
    stopListening();
    expect(await within(landed, LANDED_MS)).toBeUndefined();
  });
});

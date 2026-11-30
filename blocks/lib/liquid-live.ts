/**
 * liveUnder: what under the glass lives on its own, so a still picture of it (lib/liquid-page)
 * would show it frozen: a video, an iframe, a canvas, anything animating. A layout that only carries
 * the glass along with what lies under it is not that: the picture follows it (lib/liquid-anchor).
 * fadeBends eases each pane between bending the picture and that live frost.
 * Docs: https://airflib.com/docs/lib#liquid-live
 */
import { paintsOver } from "./liquid-over";
import { meets } from "./liquid-picture";

/**
 * What an ancestor may animate and only carry the glass along with what lies under it: the picture
 * follows, so the glass keeps bending.
 */
const CARRIES =
  /^(transform|translate|scale|rotate|zoom|top|right|bottom|left|width|height|inset|margin|inlineSize|blockSize|gridTemplate|gap|columnGap|rowGap|flexBasis|flexGrow)/;
/** How long a pane takes to change between bending a copy and showing frost, in ms. */
const BEND_FADE_MS = 160;
/** What every keyframe holds beside the properties it animates. */
const TIMING = new Set(["offset", "computedOffset", "easing", "composite"]);

/**
 * Per pane: whether something under it lives on its own (a video, an iframe, a canvas, anything
 * animating), which a still picture would show frozen; there the glass stays live frost.
 */
export function liveUnder(panes: readonly HTMLElement[], glass: HTMLElement): boolean[] {
  const moving = document
    .getAnimations()
    .filter((animation) => animation.playState === "running")
    .map((animation) => {
      if (!(animation.effect instanceof KeyframeEffect)) return null;
      const { target } = animation.effect;
      return target?.contains(glass) && carriesOnly(animation.effect) ? null : target;
    })
    .filter(
      (target): target is Element => target instanceof Element && !glass.contains(target),
    );
  const living = [...document.querySelectorAll("video, iframe, canvas")].filter(
    (element) => !glass.contains(element),
  );
  return panes.map((pane) => {
    const rect = pane.getBoundingClientRect();
    return [...moving, ...living].some(
      (element) =>
        meets(element.getBoundingClientRect(), rect) && !paintsOver(element, glass),
    );
  });
}

/** Whether an animation moves or sizes only, repainting nothing. */
function carriesOnly(effect: KeyframeEffect): boolean {
  return effect
    .getKeyframes()
    .every((keyframe) =>
      Object.keys(keyframe).every((key) => TIMING.has(key) || CARRIES.test(key)),
    );
}

/** Each pane's bend one frame on towards what is wanted of it (1 bends the copy, 0 shows frost). */
export function fadeBends(
  shown: readonly number[],
  wanted: readonly number[],
  count: number,
  elapsed: number,
): number[] {
  const step = Math.min(elapsed / BEND_FADE_MS, 1);
  return Array.from({ length: count }, (_, index) => {
    const was = shown[index] ?? 0;
    const want = wanted[index] ?? 0;
    return was + Math.sign(want - was) * Math.min(Math.abs(want - was), step);
  });
}

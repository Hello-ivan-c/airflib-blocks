/**
 * cssTime: a time a stylesheet declares, read in ms. Code that waits for a CSS glide (to clear a
 * flag, to draw what comes next) asks the stylesheet how long the glide takes, as it starts,
 * instead of keeping a second number in step by hand: a page that sets a longer theme time gets
 * the whole glide, never one cut short. The time is a custom property on the element or above it.
 * Where its value is worked out (`calc()`, a `var()` inside), register it with
 * `@property … { syntax: "<time>" }`, so the browser hands back the result, not the sum.
 * Docs: https://airflib.com/docs/lib#css-time
 */

const MS_PER_SECOND = 1000;
/** A number and its unit, as CSS writes a time: "288ms", "0.36s", ".5s". */
const CSS_TIME = /^([-+]?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?)(ms|s)$/i;

/** A CSS time in ms, or undefined for anything that is not one time (a sum, a list, nothing). */
export function parseCssTime(time: string): number | undefined {
  const [, amount, unit] = CSS_TIME.exec(time.trim()) ?? [];
  if (amount === undefined || unit === undefined) return undefined;
  const value = Number.parseFloat(amount);
  return unit.toLowerCase() === "ms" ? value : value * MS_PER_SECOND;
}

/**
 * The time `property` holds on `element`, in ms, as the page has it right now. 0 where there is
 * none to read (no element yet, or no such time): the caller then waits for nothing.
 */
export function cssTime(element: Element | null, property: string): number {
  if (!element) return 0;
  const time = parseCssTime(getComputedStyle(element).getPropertyValue(property));
  return Math.max(time ?? 0, 0);
}

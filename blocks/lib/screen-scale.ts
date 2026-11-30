/**
 * screenScale: how many screen px one of an element's own px is. A scaled ancestor (a CSS `zoom` or
 * `scale` to fit) makes a finger's px differ from the px the element moves in: divide by this.
 * Measure an element with no rotation of its own, such as a block's root.
 * Docs: https://airflib.com/docs/lib#screen-scale
 */

export function screenScale(element: HTMLElement): number {
  const { width } = element.getBoundingClientRect();
  return element.offsetWidth > 0 && width > 0 ? width / element.offsetWidth : 1;
}

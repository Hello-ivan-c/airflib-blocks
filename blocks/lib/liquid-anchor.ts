/**
 * pinPicture: keeps a picture of the page (lib/liquid-page) on what it pictures. It is pinned to
 * what lies just under the glass, so when that moves (a layout folding, a panel sliding, a scroller,
 * a zoom) the picture moves and scales with it, and says it moved so a fresh one waits for rest.
 * Scrolling the page is not a move.
 * Docs: https://airflib.com/docs/lib#liquid-anchor
 */

/** Two scales this near are one zoom; further apart, the box was laid out anew. */
const SAME_SCALE = 0.01;
/** Less than this, in px, is rounding, not a move. */
const MOVE_MIN = 0.1;

export interface Pin {
  /** Where the picture lies on the screen now, and whether what it shows moved since last asked. */
  follow: () => { rect: DOMRect; moved: boolean };
}

/**
 * What the glass lies on: the first element under its middle, inside the backdrop, that does not
 * hold the glass; with none to be found, the backdrop.
 */
export function anchorUnder(glass: HTMLElement, root: HTMLElement): Element {
  if (!("elementsFromPoint" in document)) return root;
  const at = glass.getBoundingClientRect();
  const hits = document.elementsFromPoint(at.x + at.width / 2, at.y + at.height / 2);
  let top = 0;
  hits.forEach((element, index) => {
    if (glass.contains(element)) top = index + 1;
  });
  return (
    hits
      .slice(top)
      .find((element) => root.contains(element) && !element.contains(glass)) ?? root
  );
}

/** Pins a picture that covers `zone` (screen px, as the page is laid out now) to `anchor`. */
export function pinPicture(anchor: Element, zone: DOMRectReadOnly): Pin {
  const taken = anchor.getBoundingClientRect();
  const offset = { x: zone.x - taken.x, y: zone.y - taken.y };
  // Gone from the page, the anchor can say nothing: the picture stays where it was on the page.
  const onPage = { x: zone.x + scrollX, y: zone.y + scrollY };
  let seen = { x: onPage.x, y: onPage.y, width: zone.width, height: zone.height };

  return {
    follow() {
      let rect = new DOMRect(
        onPage.x - scrollX,
        onPage.y - scrollY,
        zone.width,
        zone.height,
      );
      const gone = !anchor.isConnected;
      if (!gone) {
        const now = anchor.getBoundingClientRect();
        const scaleX = taken.width > 0 ? now.width / taken.width : 1;
        const scaleY = taken.height > 0 ? now.height / taken.height : 1;
        const scale = Math.abs(scaleX - scaleY) < SAME_SCALE ? scaleX : 1;
        rect = new DOMRect(
          now.x + offset.x * scale,
          now.y + offset.y * scale,
          zone.width * scale,
          zone.height * scale,
        );
      }
      const next = {
        x: rect.x + scrollX,
        y: rect.y + scrollY,
        width: rect.width,
        height: rect.height,
      };
      const moved = (["x", "y", "width", "height"] as const).some(
        (side) => Math.abs(next[side] - seen[side]) > MOVE_MIN,
      );
      seen = next;
      return { rect, moved };
    },
  };
}

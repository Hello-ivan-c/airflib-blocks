/**
 * createPageCopy, createPageSource: the page around the glass as a picture (lib/liquid-picture), kept up to date
 * for browsers that cannot let the glass read the page. A picture covers the glass and a margin
 * around it and stays pinned to what it pictures (lib/liquid-anchor), so scrolling or moving the
 * layout only slides it; it is retaken when the glass nears its edge, when the page under the glass
 * changes or has come to rest, or when an image or a font arrives; always when the browser is idle,
 * never in a frame and never while what it pictures moves. What a still picture would show wrong
 * (lib/liquid-live) stays live frost.
 * Docs: https://airflib.com/docs/lib#liquid-page
 */
import { anchorUnder, pinPicture, type Pin } from "./liquid-anchor";
import { liveUnder } from "./liquid-live";
import { paintsOver } from "./liquid-over";
import { meets, pictureZone, takePicture } from "./liquid-picture";
import type { MirrorSource } from "./liquid-source";

/** Around the glass, how much a picture covers, in px: room to scroll before it is retaken. */
const MARGIN = 240;
/** Longest a picture waits for the browser to be idle, in ms. */
const IDLE_TIMEOUT_MS = 200;
/** Fewest ms between two pictures: a page that keeps changing is followed, not chased. */
const MIN_GAP_MS = 120;
/** How long what is pictured has been still, or changed, before it is pictured again, in ms. */
const SETTLE_MS = 100;
/** What the glass bends, with where it lies on the screen: replaced, never changed. */
export interface Medium {
  source: MirrorSource;
  rect: DOMRect;
}

/** What lies under the panes: the picture they bend, and per pane whether it bends (1) or frosts (0). */
export interface Behind {
  medium: Medium | undefined;
  bends: number[];
}

export interface PageCopy {
  /** The picture and where it lies on the screen now; undefined until the first is taken. */
  resolve: () => { source: HTMLCanvasElement; rect: DOMRect } | undefined;
  stop: () => void;
}

export function createPageCopy(glass: HTMLElement): PageCopy {
  let picture: HTMLCanvasElement | undefined;
  let pin: Pin | undefined;
  // What the picture is of, and so as much as there is to picture.
  let backdrop: HTMLElement | undefined;
  // Where the picture lies on the screen now.
  let zone: DOMRect | undefined;
  let taking = false;
  let stale = true;
  let staleSince = -Infinity;
  let movedAt = -Infinity;
  let lastTaken = -Infinity;
  let stopped = false;

  const resting = () => performance.now() - movedAt >= SETTLE_MS;
  const take = async (urgent: boolean) => {
    if (stopped || (!urgent && !resting())) return;
    stale = false;
    lastTaken = performance.now();
    const at = glass.getBoundingClientRect();
    const wanted = new DOMRect(
      at.x - MARGIN,
      at.y - MARGIN,
      at.width + 2 * MARGIN,
      at.height + 2 * MARGIN,
    );
    const root = backdropOf(glass);
    const covered = pictureZone(root, wanted);
    // Pinned in the same moment as the page is read.
    const taken = pinPicture(anchorUnder(glass, root), covered);
    const next = await takePicture(root, covered, glass).catch(() => undefined);
    if (next) {
      picture = next;
      backdrop = root;
      pin = taken;
    }
  };
  const refresh = () => {
    if (!stale) staleSince = performance.now();
    stale = true;
  };
  /** Takes the picture that is due; `urgent`: there is none, or the glass has left it. */
  const takeWhenDue = (urgent: boolean) => {
    if (taking || !stale) return;
    const now = performance.now();
    if (now - lastTaken < MIN_GAP_MS) return;
    if (!urgent && (!resting() || now - staleSince < SETTLE_MS)) return;
    taking = true;
    whenIdle(() => {
      void take(urgent).finally(() => {
        taking = false;
      });
    });
  };

  /**
   * Whether a change on the page can show in the picture: it lies in what the picture covers, or
   * restyles the whole page (a theme on <html> or <body>). What the glass does to itself, what its
   * own ancestors note about it (a header hiding on scroll) and what is over it (a cursor) never do.
   */
  const shows = (record: MutationRecord): boolean => {
    const target =
      record.target instanceof Element ? record.target : record.target.parentElement;
    if (!target || glass.contains(target)) return false;
    if (target === document.documentElement || target === document.body) {
      return record.type === "attributes" || !zone;
    }
    if (target.contains(glass)) {
      return [...record.addedNodes, ...record.removedNodes].some(
        (node) =>
          !glass.contains(node) && !(node instanceof Element && paintsOver(node, glass)),
      );
    }
    if (zone && !meets(target.getBoundingClientRect(), zone)) return false;
    return !paintsOver(target, glass);
  };
  const changes = new MutationObserver((records) => {
    if (records.some(shows)) refresh();
  });
  changes.observe(document.documentElement, {
    subtree: true,
    childList: true,
    attributes: true,
    characterData: true,
  });
  addEventListener("resize", refresh);
  document.addEventListener("load", refresh, true);
  void document.fonts.ready.then(refresh);
  refresh();

  return {
    resolve() {
      if (!picture || !pin) {
        takeWhenDue(true);
        return undefined;
      }
      const { rect, moved } = pin.follow();
      zone = rect;
      if (moved) {
        movedAt = performance.now();
        // It slides for now; once at rest, what moved differently beside it is pictured again.
        refresh();
      }
      const at = glass.getBoundingClientRect();
      // Glass reaching past its backdrop has not left the picture: there is no more of it to take.
      const here = backdrop?.isConnected ? pictureZone(backdrop, at) : at;
      const inside =
        here.left >= rect.left - 1 &&
        here.top >= rect.top - 1 &&
        here.right <= rect.right + 1 &&
        here.bottom <= rect.bottom + 1;
      if (!inside && !stale) refresh();
      takeWhenDue(!inside);
      return { source: picture, rect };
    },
    stop() {
      stopped = true;
      changes.disconnect();
      removeEventListener("resize", refresh);
      document.removeEventListener("load", refresh, true);
    },
  };
}

/** The page as the medium: every pane bends the picture, except where something lives on its own. */
export function createPageSource(glass: HTMLElement): {
  look: (panes: readonly HTMLElement[], freshLive: boolean) => Behind;
  stop: () => void;
} {
  const copy = createPageCopy(glass);
  let live: boolean[] = [];
  return {
    look(panes, freshLive) {
      if (freshLive) live = liveUnder(panes, glass);
      const picture = copy.resolve();
      return {
        medium: picture ? { source: picture.source, rect: picture.rect } : undefined,
        bends: panes.map((_, index) => (picture && !live[index] ? 1 : 0)),
      };
    },
    stop: copy.stop,
  };
}

/**
 * What lies under the glass: its nearest ancestor that covers what shows of it and paints something
 * (a fill, a picture, a video) — a card, a hero, a section — or else the page itself. What an
 * ancestor clips does not show: glass wider than the panel that cuts it still lies on that panel,
 * never on the page behind the panel.
 */
export function backdropOf(glass: HTMLElement): HTMLElement {
  let at = glass.getBoundingClientRect();
  for (
    let node = glass.parentElement;
    node && node !== document.body;
    node = node.parentElement
  ) {
    const rect = node.getBoundingClientRect();
    const { overflowX, overflowY } = getComputedStyle(node);
    if (overflowX !== "visible" && overflowY !== "visible") at = pictureZone(node, at);
    const covers =
      rect.left <= at.left + 1 &&
      rect.top <= at.top + 1 &&
      rect.right >= at.right - 1 &&
      rect.bottom >= at.bottom - 1;
    if (covers && paints(node, at, glass)) return node;
  }
  return document.body;
}

/** Whether an element paints a fill or holds a picture, video or canvas over `area`, the glass's own aside. */
function paints(element: HTMLElement, area: DOMRect, glass: HTMLElement): boolean {
  const style = getComputedStyle(element);
  const filled =
    style.backgroundImage !== "none" ||
    !/rgba\([^)]*,\s*0\)|transparent/.test(style.backgroundColor);
  if (filled) return true;
  return [...element.querySelectorAll("img, video, canvas")].some((media) => {
    if (glass.contains(media)) return false;
    const rect = media.getBoundingClientRect();
    return (
      rect.left <= area.left &&
      rect.top <= area.top &&
      rect.right >= area.right &&
      rect.bottom >= area.bottom
    );
  });
}

function whenIdle(run: () => void): void {
  if (typeof requestIdleCallback === "function") {
    requestIdleCallback(run, { timeout: IDLE_TIMEOUT_MS });
  } else setTimeout(run, 0);
}

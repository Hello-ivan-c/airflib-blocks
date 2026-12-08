/**
 * takePicture: a picture of the page around the glass, for browsers that cannot let it read the
 * page (Safari, every browser on iPhone, Firefox). Drawn in three layers, in the order a page paints
 * them: the boxes, copied with their computed styles into an SVG `foreignObject`; the images, videos
 * and canvases, drawn straight from the page; the text, the same copy with only its ink left. The
 * copy is made once; a style sheet inside each SVG switches off the other layer's paint. Each SVG is
 * drawn from a data URL (which every browser lets a page read back; Safari refuses a blob URL) and
 * holds nothing to load, so it draws whole the moment it decodes. Only what lies near the glass is
 * copied in full; the rest keeps its place as empty boxes, so a large page costs little more than the
 * part under the glass. The glass itself is left out, and so is what is over it (lib/liquid-over).
 * Docs: https://airflib.com/docs/lib#liquid-picture
 */
import { paintsOver } from "./liquid-over";
import { drawMedia, isMirrorSource } from "./liquid-source";
import { styleDefaults } from "./liquid-style-defaults";
import { screenScale } from "./screen-scale";

const SVG_NS = "http://www.w3.org/2000/svg";
const XHTML_NS = "http://www.w3.org/1999/xhtml";
/** Pictures are drawn at the screen's density, up to this: a phone's screen. */
const MAX_RATIO = 2;

/** `ground`: the boxes without their text; `ink`: only the text. Media are in neither. */
type Layer = "ground" | "ink";

/** What one layer switches off in every element; `!important` outranks the copied inline styles. */
const LAYER_OFF: Record<Layer, string> = {
  ground:
    "*{color:transparent!important;-webkit-text-fill-color:transparent!important;text-shadow:none!important}",
  ink: "*{background:none!important;border-color:transparent!important;box-shadow:none!important;outline:none!important}",
};

/** Whether a rectangle lies, even partly, inside another. */
export function meets(rect: DOMRectReadOnly, zone: DOMRectReadOnly): boolean {
  return (
    rect.right > zone.left &&
    rect.left < zone.right &&
    rect.bottom > zone.top &&
    rect.top < zone.bottom
  );
}

/** As much of `wanted` as the backdrop covers: past its edge there is nothing of it to bend. */
export function pictureZone(root: HTMLElement, wanted: DOMRectReadOnly): DOMRect {
  const box = root.getBoundingClientRect();
  const left = Math.max(wanted.left, box.left);
  const top = Math.max(wanted.top, box.top);
  return new DOMRect(
    left,
    top,
    Math.min(wanted.right, box.right) - left,
    Math.min(wanted.bottom, box.bottom) - top,
  );
}

/**
 * A picture of `root` (the backdrop, lib/liquid-page), as much of it as lies in `zone` (screen px),
 * at the screen's density, in a canvas (which, unlike an SVG image, Safari uploads to WebGL). It
 * shows the page as laid out now, scrolled where it is.
 */
export async function takePicture(
  root: HTMLElement,
  zone: DOMRect,
  glass: HTMLElement,
): Promise<HTMLCanvasElement | undefined> {
  const width = Math.round(zone.width);
  const height = Math.round(zone.height);
  if (width <= 0 || height <= 0) return undefined;
  const ratio = Math.min(window.devicePixelRatio || 1, MAX_RATIO);
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(width * ratio);
  canvas.height = Math.round(height * ratio);
  const context = canvas.getContext("2d");
  if (!context) return undefined;
  // Under everything, the page's own colour: the page may paint it on <html>, outside the copy,
  // and what is left transparent would turn black on the graphics card.
  context.fillStyle = pageColor();
  context.fillRect(0, 0, canvas.width, canvas.height);
  const picture = pictureOf(root, glass, zone, ratio);
  // Media are read before the first wait: the page may move meanwhile, and one picture is one moment.
  const media = document.createElement("canvas");
  media.width = canvas.width;
  media.height = canvas.height;
  const mediaContext = media.getContext("2d");
  if (!mediaContext) return undefined;
  mediaContext.scale(ratio, ratio);
  drawMedia(mediaContext, root, glass, zone);
  context.drawImage(await draw(picture, "ground"), 0, 0);
  context.drawImage(media, 0, 0);
  context.drawImage(await draw(picture, "ink"), 0, 0);
  return canvas;
}

/** The colour the page is painted with: the root's, else the body's (which the page takes), else white. */
function pageColor(): string {
  for (const element of [document.documentElement, document.body]) {
    const color = getComputedStyle(element).backgroundColor;
    if (!/rgba\([^)]*,\s*0\)|transparent/.test(color)) return color;
  }
  return "white";
}

/** The copy of `root` in an SVG, the zone at its corner, with an empty sheet for the layer. */
function pictureOf(
  root: HTMLElement,
  glass: HTMLElement,
  zone: DOMRect,
  ratio: number,
): { svg: SVGSVGElement; sheet: HTMLStyleElement } {
  const box = root.getBoundingClientRect();
  // Inside a scaled ancestor (a demo zoomed to fit), screen px are not the copy's own: its boxes
  // keep their own sizes, and the picture is scaled to the screen as a whole.
  const zoom = zoomOf(root, box);
  const copy = copyOf(root, { glass, zone, box, zoom }, undefined);
  styleDefaults.close();
  if (!(copy instanceof HTMLElement)) throw new Error("nothing to copy");
  copy.style.setProperty("margin", "0");
  // Place the zone at the picture's corner; Safari scales a transform, never a viewBox, here.
  // Absolute: what is lifted out of the flow (fixed elements) measures from the backdrop itself.
  copy.style.setProperty("position", "absolute");
  copy.style.setProperty("left", "0");
  copy.style.setProperty("top", "0");
  copy.style.setProperty("width", `${String(box.width / zoom)}px`);
  copy.style.setProperty("height", `${String(box.height / zoom)}px`);
  copy.style.setProperty("transform-origin", "0 0");
  copy.style.setProperty(
    "transform",
    `scale(${String(ratio * zoom)}) translate(${String((box.left - zone.left) / zoom)}px, ${String((box.top - zone.top) / zoom)}px)`,
  );
  copy.setAttribute("xmlns", XHTML_NS);
  const sheet = document.createElement("style");
  copy.prepend(sheet);
  const svg = document.createElementNS(SVG_NS, "svg");
  svg.setAttribute("width", String(Math.round(zone.width * ratio)));
  svg.setAttribute("height", String(Math.round(zone.height * ratio)));
  const frame = document.createElementNS(SVG_NS, "foreignObject");
  frame.setAttribute("width", "100%");
  frame.setAttribute("height", "100%");
  frame.append(copy);
  svg.append(frame);
  return { svg, sheet };
}

/**
 * Screen px per px of `root`'s own (lib/screen-scale). That reads a whole number of own px, so a
 * box 333.4 px wide would pass for one scaled by a hair, and its copy be laid out a hair narrower
 * than the page: less than a pixel of difference is that rounding, not a zoom.
 */
function zoomOf(root: HTMLElement, box: DOMRect): number {
  return Math.abs(box.width - root.offsetWidth) < 1 ? 1 : screenScale(root);
}

/** One layer of the picture as an image, decoded and ready to draw. */
async function draw(
  { svg, sheet }: { svg: SVGSVGElement; sheet: HTMLStyleElement },
  which: Layer,
): Promise<HTMLImageElement> {
  sheet.textContent = LAYER_OFF[which];
  const markup = new XMLSerializer().serializeToString(svg);
  const image = new Image();
  image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(markup)}`;
  await image.decode();
  return image;
}

interface CopyPlan {
  glass: HTMLElement;
  zone: DOMRect;
  /** The backdrop's box: fixed elements are placed against it, where they show. */
  box: DOMRect;
  /** Screen px per px of the backdrop's own (lib/screen-scale). */
  zoom: number;
}

/**
 * A copy of `text`, kept on one line where the page shows it on one. A box sized by its text is
 * copied at its computed width, which the browser gives a hair narrower than the words themselves
 * (181.84 px for 181.88 px): laid out again, the copy would break the line the page keeps whole,
 * and the picture's text sit a line taller than the page's.
 */
function copyText(text: Text, parent: CSSStyleDeclaration | undefined): Node {
  const copy = text.cloneNode();
  // Only where lines break as usual; `nowrap` would also gather spaces that `pre` keeps.
  const wraps =
    parent?.whiteSpace === "normal" && text.parentElement instanceof HTMLElement;
  if (!wraps || text.data.trim() === "") return copy;
  const range = document.createRange();
  range.selectNodeContents(text);
  if (range.getClientRects().length !== 1) return copy;
  const line = document.createElement("span");
  line.style.setProperty("white-space", "nowrap");
  line.append(copy);
  return line;
}

/**
 * A deep copy carrying its computed styles: only those a copy would not get anyway (by inheriting
 * them from its parent, or as the browser's default for its tag), which keeps the picture small.
 * Media become empty boxes (they are drawn straight from the page), anything outside the zone an
 * empty box of its size, and the glass is left out. `parent`: the parent's computed style.
 */
function copyOf(
  node: Node,
  plan: CopyPlan,
  parent: CSSStyleDeclaration | undefined,
): Node | undefined {
  const top = parent === undefined;
  if (node === plan.glass) return undefined;
  if (node instanceof Text) return copyText(node, parent);
  if (!(node instanceof HTMLElement || node instanceof SVGElement)) return undefined;
  if (node instanceof HTMLScriptElement || node instanceof HTMLStyleElement) {
    return undefined;
  }
  // Only where the copy branches off the glass's own ancestors can something be over it.
  if (!top && node.parentNode?.contains(plan.glass) && paintsOver(node, plan.glass)) {
    return undefined;
  }
  const media = isMirrorSource(node) || node instanceof HTMLIFrameElement;
  // Only a box with a size can be judged by it: an empty one (`display: contents`, a wrapper of
  // what overflows it) may still hold what shows in the zone.
  const rect = node.getBoundingClientRect();
  const sized = rect.width > 0 && rect.height > 0;
  const outside = !top && sized && !meets(rect, plan.zone);
  const copy = media ? document.createElement("span") : node.cloneNode(false);
  if (!(copy instanceof HTMLElement || copy instanceof SVGElement)) return undefined;
  const computed = getComputedStyle(node);
  const base = node instanceof HTMLElement ? styleDefaults.of(node.localName) : undefined;
  for (const name of computed) {
    const value = computed.getPropertyValue(name);
    const given =
      base?.get(name) === value && (!parent || parent.getPropertyValue(name) === value);
    if (!given) copy.style.setProperty(name, value);
  }
  // Visibility inherited from outside (a card still fading in) is not copied: the picture shows
  // the page as it is about to be seen.
  const inherited = parent?.visibility === "hidden";
  if (computed.visibility === "hidden" && (top || inherited)) {
    copy.style.setProperty("visibility", "visible");
  }
  // A fixed element is placed against the screen; in the copy, against the backdrop, where it shows.
  if (!top && computed.position === "fixed") {
    copy.style.setProperty("position", "absolute");
    copy.style.setProperty(
      "left",
      `${String((rect.left - plan.box.left) / plan.zoom)}px`,
    );
    copy.style.setProperty("top", `${String((rect.top - plan.box.top) / plan.zoom)}px`);
    copy.style.setProperty("right", "auto");
    copy.style.setProperty("bottom", "auto");
    copy.style.setProperty("width", `${String(rect.width / plan.zoom)}px`);
    copy.style.setProperty("height", `${String(rect.height / plan.zoom)}px`);
    copy.style.setProperty("transform", "none");
  }
  if (media || outside) {
    if (media) copy.style.setProperty("visibility", "hidden");
    copy.style.setProperty("width", `${String(rect.width / plan.zoom)}px`);
    copy.style.setProperty("height", `${String(rect.height / plan.zoom)}px`);
    if (computed.display === "inline") copy.style.setProperty("display", "inline-block");
    return copy;
  }
  for (const child of node.childNodes) {
    const childCopy = copyOf(child, plan, computed);
    if (childCopy) copy.appendChild(childCopy);
  }
  return copy;
}

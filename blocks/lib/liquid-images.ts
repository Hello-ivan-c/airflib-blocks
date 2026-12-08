/**
 * liquidImages: the pictures panes of liquid glass are filled with. Each pane names its own
 * (`setPaneImage`); a sheet gathers its panes' pictures into one atlas, a single texture for the
 * graphics card (lib/liquid-gpu), so the shader can blend any of them wherever two panes flow together.
 * Docs: https://airflib.com/docs/lib#liquid-images
 */

/** Each pane's picture, by its element: the sheet reads them every frame. */
const paneImages = new WeakMap<HTMLElement, string>();

/** Names the picture a pane is filled with; the returned function takes it away again. */
export function setPaneImage(pane: HTMLElement, src: string): () => void {
  paneImages.set(pane, src);
  return () => {
    if (paneImages.get(pane) === src) paneImages.delete(pane);
  };
}

export function paneImage(pane: HTMLElement): string | undefined {
  return paneImages.get(pane);
}

/** A cell of the atlas, as shares of it: left, top, width, height. */
export type AtlasCell = readonly [number, number, number, number];

export interface ImageAtlas {
  canvas: HTMLCanvasElement;
  /** Per pane, in the order asked: where its picture lies in the atlas, or undefined for none. */
  cells: readonly (AtlasCell | undefined)[];
  /** Per pane: its picture's own width over height (1 for a pane with none). */
  aspects: readonly number[];
}

/** One picture's square cell, in px, at most: sharp enough for a pane twice as dense as the screen. */
const CELL_MOST_PX = 1024;
/** The atlas's side, at most: every graphics card takes a texture this large. */
const ATLAS_MOST_PX = 2048;

/** How `count` square cells are laid out: as near a square as can be, each as large as the atlas allows. */
export function atlasLayout(count: number): {
  columns: number;
  rows: number;
  cell: number;
} {
  const columns = Math.max(1, Math.ceil(Math.sqrt(count)));
  const rows = Math.max(1, Math.ceil(count / columns));
  const cell = Math.min(
    CELL_MOST_PX,
    Math.floor(ATLAS_MOST_PX / columns),
    Math.floor(ATLAS_MOST_PX / rows),
  );
  return { columns, rows, cell };
}

type Loading = HTMLImageElement | "failed";

/**
 * Loads the pictures a sheet's panes ask for and keeps them in one atlas, rebuilt only when the
 * pictures change. `onChange` is called when one arrives or fails, so the sheet draws again.
 */
export function createImageAtlas(onChange: () => void) {
  const images = new Map<string, Loading>();
  let built: { key: string; atlas: ImageAtlas } | undefined;

  function load(src: string): Loading | undefined {
    const known = images.get(src);
    if (known === "failed" || known?.complete) return known;
    if (known) return undefined;
    const image = new Image();
    // Read by the graphics card, so a picture from another site must allow it (CORS).
    image.crossOrigin = "anonymous";
    image.decoding = "async";
    image.onload = onChange;
    image.onerror = () => {
      images.set(src, "failed");
      onChange();
    };
    image.src = src;
    images.set(src, image);
    return undefined;
  }

  return {
    /**
     * The atlas for these panes' pictures, once all of them are in; `failed` if one could not be
     * read, so the sheet shows them plainly instead.
     */
    atlasFor(
      sources: readonly (string | undefined)[],
    ): ImageAtlas | "failed" | undefined {
      const distinct = [...new Set(sources.filter((src): src is string => Boolean(src)))];
      if (distinct.length === 0) return undefined;
      const loaded = distinct.map(load);
      if (loaded.includes("failed")) return "failed";
      const ready = loaded.filter(
        (image): image is HTMLImageElement => image !== undefined,
      );
      if (ready.length < distinct.length) return undefined;
      const key = sources.join("\n");
      if (built?.key !== key) built = { key, atlas: drawAtlas(sources, distinct, ready) };
      return built.atlas;
    },
    dispose() {
      for (const image of images.values()) {
        if (image !== "failed") image.onload = image.onerror = null;
      }
      images.clear();
      built = undefined;
    },
  };
}

/** Each picture squeezed into its square cell; the shader undoes the squeeze with its aspect. */
function drawAtlas(
  sources: readonly (string | undefined)[],
  distinct: readonly string[],
  images: readonly HTMLImageElement[],
): ImageAtlas {
  const { columns, rows, cell } = atlasLayout(distinct.length);
  const canvas = document.createElement("canvas");
  canvas.width = columns * cell;
  canvas.height = rows * cell;
  const context = canvas.getContext("2d");
  const cellOf = new Map<string, { cell: AtlasCell; aspect: number }>();
  distinct.forEach((src, index) => {
    const image = images[index];
    if (!image) return;
    const column = index % columns;
    const row = Math.floor(index / columns);
    context?.drawImage(image, column * cell, row * cell, cell, cell);
    cellOf.set(src, {
      cell: [column / columns, row / rows, 1 / columns, 1 / rows],
      aspect: image.naturalWidth / Math.max(1, image.naturalHeight),
    });
  });
  return {
    canvas,
    cells: sources.map((src) => (src ? cellOf.get(src)?.cell : undefined)),
    aspects: sources.map((src) => (src ? (cellOf.get(src)?.aspect ?? 1) : 1)),
  };
}

/**
 * createGlassPainter: all of the glass that the page itself does not draw, drawn by the graphics
 * card in one pass. A shader takes the panes (where, how round, how stretched, how pressed) and
 * works out, per pixel, the joined shape, its antialiased edge, the lens, the rim light and the tint,
 * and, where a pane lies over an image, a video or a canvas, the bent copy of it with its rainbow.
 * Each frame the processor only hands over a few numbers per pane, so it holds 120 frames a second.
 * Docs: https://airflib.com/docs/lib#liquid-gpu
 */
import type { Rgba } from "./css-color";
import { createFrost, type Frost } from "./liquid-frost";
import { compileProgram, VERTEX } from "./gl-program";
import { FRAGMENT, MAX_PANES } from "./liquid-shader";
import type { GlassPane } from "./liquid-shape";
import { contentBox, intrinsicSize, type MirrorSource } from "./liquid-source";

export interface GlassScene {
  panes: readonly GlassPane[];
  /** Per pane: bend the copy of the medium under it (1) or leave the page's frost showing (0). */
  bends: readonly number[];
  /** The medium under the bending panes, with where it lies on the page. */
  medium?: { source: MirrorSource; rect: DOMRectReadOnly } | undefined;
  /** Where the sheet is on the page, and screen px per CSS px of it. */
  glassRect: DOMRectReadOnly;
  zoom: number;
  /** Size of the sheet in its own CSS px, and canvas px per CSS px. */
  width: number;
  height: number;
  density: number;
  merge: number;
  /** How far in from the edge the glass bends, in px (lib/liquid-field's bendDepth): the same in every browser. */
  depth: number;
  refraction: number;
  dispersion: number;
  blur: number;
  saturation: number;
  tint: Rgba;
  /** The hairline along the edge. */
  outline: Rgba;
  rim: number;
  /** 0–1: how far the glass reads as a dip (frosted), lit from the far edge, rather than as a lens. */
  recess: number;
}

export interface GlassPainter {
  draw: (scene: GlassScene) => void;
  dispose: () => void;
}

const QUAD_CORNERS = 4;
/** Below this blur (in px of the medium) the copy is drawn sharp, with no frost pass. */
const MIN_SIGMA = 0.5;
const BYTE = 255;
const RECT_PARTS = 4;
const DIR_PARTS = 2;

/** A painter on `canvas`, or undefined where WebGL is missing or switched off. */
export function createGlassPainter(canvas: HTMLCanvasElement): GlassPainter | undefined {
  const gl = canvas.getContext("webgl", { premultipliedAlpha: true, antialias: false });
  if (!gl) return undefined;
  const linked = compileProgram(gl, VERTEX, FRAGMENT);
  if (!linked) return undefined;
  const program: WebGLProgram = linked;
  gl.useProgram(program);
  const corners = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, corners);
  gl.bufferData(
    gl.ARRAY_BUFFER,
    new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]),
    gl.STATIC_DRAW,
  );
  const corner = gl.getAttribLocation(program, "aCorner");
  gl.enableVertexAttribArray(corner);
  gl.vertexAttribPointer(corner, 2, gl.FLOAT, false, 0, 0);
  const mediumTexture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, mediumTexture);
  for (const [name, value] of [
    [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE],
    [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
    [gl.TEXTURE_MIN_FILTER, gl.LINEAR],
    [gl.TEXTURE_MAG_FILTER, gl.LINEAR],
  ] as const) {
    gl.texParameteri(gl.TEXTURE_2D, name, value);
  }
  const at = (name: string) => gl.getUniformLocation(program, name);
  const rects = new Float32Array(MAX_PANES * RECT_PARTS);
  const shapes = new Float32Array(MAX_PANES * RECT_PARTS);
  const dirs = new Float32Array(MAX_PANES * DIR_PARTS);
  let uploaded: MirrorSource | undefined;
  let frost: Frost | undefined;
  let frosted = "";
  let frostedTexture: WebGLTexture | undefined;
  let uploads = 0;

  return {
    draw(scene) {
      const width = Math.max(1, Math.round(scene.width * scene.density));
      const height = Math.max(1, Math.round(scene.height * scene.density));
      if (canvas.width !== width) canvas.width = width;
      if (canvas.height !== height) canvas.height = height;
      const count = Math.min(scene.panes.length, MAX_PANES);
      for (let index = 0; index < count; index++) {
        const pane = scene.panes[index];
        if (!pane) continue;
        rects.set([pane.x, pane.y, pane.width, pane.height], index * RECT_PARTS);
        shapes.set(
          [
            pane.radius,
            pane.press ?? 0,
            pane.stretch?.amount ?? 0,
            scene.bends[index] ?? 0,
          ],
          index * RECT_PARTS,
        );
        dirs.set([pane.stretch?.x ?? 1, pane.stretch?.y ?? 0], index * DIR_PARTS);
      }
      gl.uniform2f(at("uSheet"), scene.width, scene.height);
      gl.uniform1f(at("uDensity"), scene.density);
      gl.uniform1i(at("uCount"), count);
      gl.uniform4fv(at("uRect"), rects);
      gl.uniform4fv(at("uShape"), shapes);
      gl.uniform2fv(at("uDir"), dirs);
      gl.uniform1f(at("uMerge"), scene.merge);
      gl.uniform1f(at("uDepth"), scene.depth);
      gl.uniform1f(at("uRefraction"), scene.refraction);
      gl.uniform1f(at("uDispersion"), scene.dispersion);
      gl.uniform1f(at("uSaturation"), scene.saturation);
      const [red, green, blue, alpha] = scene.tint;
      gl.uniform4f(at("uTint"), red / BYTE, green / BYTE, blue / BYTE, alpha);
      const [outRed, outGreen, outBlue, outAlpha] = scene.outline;
      gl.uniform4f(
        at("uOutline"),
        outRed / BYTE,
        outGreen / BYTE,
        outBlue / BYTE,
        outAlpha,
      );
      gl.uniform1f(at("uRim"), scene.rim);
      gl.uniform1f(at("uRecess"), scene.recess);
      gl.uniform1i(at("uHasMedium"), uploadMedium(scene) ? 1 : 0);
      gl.viewport(0, 0, width, height);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, QUAD_CORNERS);
    },
    dispose() {
      gl.deleteTexture(mediumTexture);
      frost?.dispose();
      gl.deleteBuffer(corners);
      gl.deleteProgram(program);
    },
  };

  /** Sends the medium under the glass (once for each picture) and where it lies. */
  function uploadMedium(scene: GlassScene): boolean {
    const medium = scene.medium;
    const size = medium ? intrinsicSize(medium.source) : undefined;
    if (!gl || !medium || !size) return false;
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, mediumTexture);
    if (uploaded !== medium.source) {
      try {
        gl.texImage2D(
          gl.TEXTURE_2D,
          0,
          gl.RGBA,
          gl.RGBA,
          gl.UNSIGNED_BYTE,
          medium.source,
        );
      } catch {
        // Another site's image or video served without CORS can be shown but never read.
        uploaded = undefined;
        return false;
      }
      uploaded = medium.source;
      uploads++;
    }
    const fit = contentBox(medium.source, medium.rect, size);
    // Frost it once per change: the glass then samples the frosted copy once per pixel.
    const sigma = (scene.blur * scene.zoom) / fit.scaleX;
    let texture = mediumTexture;
    if (sigma >= MIN_SIGMA) {
      frost ??= createFrost(gl, corners);
      const key = `${String(uploads)}:${sigma.toFixed(2)}`;
      if (frost && key !== frosted) {
        frostedTexture = frost.run(mediumTexture, size.width, size.height, sigma);
        frosted = key;
        gl.useProgram(program);
        gl.bindBuffer(gl.ARRAY_BUFFER, corners);
        gl.enableVertexAttribArray(corner);
        gl.vertexAttribPointer(corner, 2, gl.FLOAT, false, 0, 0);
      }
      texture = frostedTexture ?? mediumTexture;
    }
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.uniform1i(at("uMedium"), 0);
    gl.uniform2f(at("uGlassOrigin"), scene.glassRect.left, scene.glassRect.top);
    gl.uniform1f(at("uZoom"), scene.zoom);
    gl.uniform2f(at("uFitOrigin"), fit.left, fit.top);
    gl.uniform2f(at("uFitScale"), fit.scaleX, fit.scaleY);
    gl.uniform2f(at("uMediumSize"), size.width, size.height);
    return true;
  }
}

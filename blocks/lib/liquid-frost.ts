/**
 * createFrost: frosts the medium under the glass on the graphics card, before the glass bends it:
 * a true Gaussian blur in two passes (across, then down), as Chromium's live filter frosts the page,
 * so the copy is as soft as the real thing, never grainy. It runs only when the medium or the frost
 * changes (each frame for a video), into a texture the glass then samples once per pixel.
 * Docs: https://airflib.com/docs/lib#liquid-frost
 */
import { compileProgram, VERTEX } from "./gl-program";
import { BLUR } from "./liquid-shader";

/** The frosted copy is drawn at most this many px on its long side: a blur needs no more. */
const MAX_SIDE = 1024;
/** Taps per sigma: 15 taps cover ±7, so a sigma of 3 taps reaches past two sigmas each way. */
const TAPS_PER_SIGMA = 3;
const QUAD_CORNERS = 4;

export interface Frost {
  /**
   * Blurs `source` (a texture of `width` × `height` px) by `sigma` of its px; returns the frosted
   * texture. The caller's program, buffer and framebuffer are restored only as far as unbinding.
   */
  run: (
    source: WebGLTexture,
    width: number,
    height: number,
    sigma: number,
  ) => WebGLTexture;
  dispose: () => void;
}

export function createFrost(
  gl: WebGLRenderingContext,
  corners: WebGLBuffer,
): Frost | undefined {
  const program = compileProgram(gl, VERTEX, BLUR);
  if (!program) return undefined;
  const targets = [target(gl), target(gl)] as const;
  const at = (name: string) => gl.getUniformLocation(program, name);
  const corner = gl.getAttribLocation(program, "aCorner");

  return {
    run(source, width, height, sigma) {
      const shrink = Math.min(1, MAX_SIDE / Math.max(width, height));
      const outWidth = Math.max(1, Math.round(width * shrink));
      const outHeight = Math.max(1, Math.round(height * shrink));
      const spacing = Math.max(1, (sigma * shrink) / TAPS_PER_SIGMA);
      const tapSigma = (sigma * shrink) / spacing;
      gl.useProgram(program);
      gl.bindBuffer(gl.ARRAY_BUFFER, corners);
      gl.enableVertexAttribArray(corner);
      gl.vertexAttribPointer(corner, 2, gl.FLOAT, false, 0, 0);
      gl.uniform1i(at("uImage"), 0);
      gl.uniform1f(at("uSigma"), Math.max(tapSigma, Number.EPSILON));
      gl.viewport(0, 0, outWidth, outHeight);
      // Across into the first target, then down into the second. Each pass draws the image upside
      // down into its framebuffer, so two passes leave it the right way up.
      const passes = [
        [source, targets[0], [spacing / outWidth, 0]],
        [targets[0].texture, targets[1], [0, spacing / outHeight]],
      ] as const;
      for (const [from, into, [stepX, stepY]] of passes) {
        into.size(outWidth, outHeight);
        gl.bindFramebuffer(gl.FRAMEBUFFER, into.framebuffer);
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, from);
        gl.uniform2f(at("uStep"), stepX, stepY);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, QUAD_CORNERS);
      }
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      return targets[1].texture;
    },
    dispose() {
      for (const each of targets) each.dispose();
      gl.deleteProgram(program);
    },
  };
}

/** A texture to draw into, resized on demand. */
function target(gl: WebGLRenderingContext) {
  const texture = gl.createTexture();
  const framebuffer = gl.createFramebuffer();
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  let width = 0;
  let height = 0;
  return {
    texture,
    framebuffer,
    size(nextWidth: number, nextHeight: number) {
      if (nextWidth === width && nextHeight === height) return;
      width = nextWidth;
      height = nextHeight;
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.texImage2D(
        gl.TEXTURE_2D,
        0,
        gl.RGBA,
        width,
        height,
        0,
        gl.RGBA,
        gl.UNSIGNED_BYTE,
        null,
      );
      gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer);
      gl.framebufferTexture2D(
        gl.FRAMEBUFFER,
        gl.COLOR_ATTACHMENT0,
        gl.TEXTURE_2D,
        texture,
        0,
      );
    },
    dispose() {
      gl.deleteTexture(texture);
      gl.deleteFramebuffer(framebuffer);
    },
  };
}

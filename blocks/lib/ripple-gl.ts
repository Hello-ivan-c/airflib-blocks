/**
 * createRipplePainter: runs lib/ripple-shader in a canvas over two pictures, the old and the new,
 * a frame of the discharge at a time. The new one may come later (`setNext`): until then the old
 * stands in for it, which is all a gathering shows. Where WebGL is missing, or a picture may not
 * be read (it holds an image from another site, served without CORS), it returns nothing and the
 * caller changes its pictures some plainer way. `dispose` gives the graphics card back
 * everything, the context included, so a page of many of them never runs out of contexts.
 * Docs: https://airflib.com/docs/lib#ripple-gl
 */
import { compileProgram, VERTEX } from "./gl-program";
import { RIPPLE_FRAGMENT } from "./ripple-shader";

/** One frame, every length in canvas px (see lib/ripple-shader for what each does). */
export interface RippleFrame {
  origin: { x: number; y: number };
  gravity: number;
  core: number;
  reach: number;
  front: number;
  launched: number;
  direction: number;
  lens: number;
  breadth: number;
  split: number;
  haze: number;
  simmer: number;
  drag: number;
  hazeTail: number;
  grain: number;
  time: number;
  blur: number;
}

/** Each of a frame's numbers and the uniform it goes to. */
const UNIFORMS: readonly (readonly [Exclude<keyof RippleFrame, "origin">, string])[] = [
  ["gravity", "uGravity"],
  ["core", "uCore"],
  ["reach", "uReach"],
  ["front", "uFront"],
  ["launched", "uLaunched"],
  ["direction", "uDirection"],
  ["lens", "uLens"],
  ["breadth", "uBreadth"],
  ["split", "uSplit"],
  ["haze", "uHaze"],
  ["simmer", "uSimmer"],
  ["drag", "uDrag"],
  ["hazeTail", "uHazeTail"],
  ["grain", "uGrain"],
  ["time", "uTime"],
  ["blur", "uBlur"],
];

export interface RipplePainter {
  draw: (frame: RippleFrame) => void;
  /**
   * The new picture, the size of the old; it shows behind the front from then on. False if it
   * may not be read: the old one stays, and the caller changes some plainer way.
   */
  setNext: (next: HTMLCanvasElement) => boolean;
  dispose: () => void;
}

const QUAD_CORNERS = 4;

/** `old` is a picture the size of the canvas, which this sizes to it. */
export function createRipplePainter(
  canvas: HTMLCanvasElement,
  old: HTMLCanvasElement,
): RipplePainter | undefined {
  canvas.width = old.width;
  canvas.height = old.height;
  const gl = canvas.getContext("webgl", { premultipliedAlpha: true, antialias: false });
  if (!gl) return undefined;
  const program = compileProgram(gl, VERTEX, RIPPLE_FRAGMENT);
  const corners = gl.createBuffer();
  // One texture for each picture, the old and the new, each left bound to a unit of its own.
  const textures = [0, 1].map((unit) => {
    const texture = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    // Pictures of any size: no mipmaps, and edges that hold their last pixel.
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return texture;
  });
  const dispose = () => {
    for (const texture of textures) gl.deleteTexture(texture);
    gl.deleteBuffer(corners);
    if (program) gl.deleteProgram(program);
    gl.getExtension("WEBGL_lose_context")?.loseContext();
  };
  /** Sends a picture to its unit's texture; false if the browser will not let it be read. */
  const upload = (unit: number, picture: HTMLCanvasElement): boolean => {
    gl.activeTexture(gl.TEXTURE0 + unit);
    try {
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, picture);
    } catch {
      // Another site's image, served without CORS, can be shown on the page but never read.
      return false;
    }
    return true;
  };
  if (!program || !upload(0, old) || !upload(1, old)) {
    dispose();
    return undefined;
  }
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, corners);
  gl.bufferData(
    gl.ARRAY_BUFFER,
    new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]),
    gl.STATIC_DRAW,
  );
  const corner = gl.getAttribLocation(program, "aCorner");
  gl.enableVertexAttribArray(corner);
  gl.vertexAttribPointer(corner, 2, gl.FLOAT, false, 0, 0);
  const at = (name: string) => gl.getUniformLocation(program, name);
  gl.uniform1i(at("uOld"), 0);
  gl.uniform1i(at("uNew"), 1);
  gl.uniform2f(at("uSize"), canvas.width, canvas.height);
  gl.viewport(0, 0, canvas.width, canvas.height);
  const origin = at("uOrigin");
  const numbers = UNIFORMS.map(([key, name]) => [key, at(name)] as const);

  return {
    draw(frame) {
      gl.uniform2f(origin, frame.origin.x, frame.origin.y);
      for (const [key, location] of numbers) gl.uniform1f(location, frame[key]);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, QUAD_CORNERS);
    },
    setNext: (next) => upload(1, next),
    dispose,
  };
}

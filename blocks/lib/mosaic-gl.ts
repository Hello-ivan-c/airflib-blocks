/**
 * createMosaicPainter: develops a picture out of a field of dots on the graphics card
 * (lib/mosaic-shader) into a canvas, a frame from the scene it is handed: how far the picture has
 * come, when the dots appeared and the picture began to form, the colours known so far, and the
 * waves of presses. The picture's colours at every level of detail (lib/mosaic-picture works them
 * out, a texel a tile) are handed over as each picture arrives, and the last ones kept so the new
 * can blend over them; the sharp picture is handed over too. Where WebGL is missing it returns
 * nothing, and once the browser takes the context away `draw` says so. A picture the page may not
 * read (another site's, served without CORS) never gets here: the caller finds out first, when it
 * works out the colours.
 * Docs: https://airflib.com/docs/lib#mosaic-gl
 */
import { compileProgram, VERTEX } from "./gl-program";
import { MAX_LEVELS, type MosaicLayout } from "./mosaic-picture";
import { MOSAIC_FRAGMENT } from "./mosaic-shader";
import { createWaveUniforms, type Rgba01, type ScanWaves } from "./scan-gl";

export interface MosaicScene extends ScanWaves {
  /** Canvas px, and canvas px per CSS px. */
  width: number;
  height: number;
  density: number;
  /** The levels the colours were worked out for. */
  layout: MosaicLayout;
  /** Which way the dots appear, the waves of detail travel and the picture forms: a unit vector, y down. */
  travel: readonly [x: number, y: number];
  /** A press held on the block: where, in canvas px, and when it went down and was let go, in s. */
  source: readonly [x: number, y: number, start: number, end: number];
  /** How far the picture has come, 0–1, smoothed: the detail the dots show. */
  progress: number;
  /** How long ago the dots began to appear, and the picture to form; below 0, not yet. In s. */
  appear: number;
  melt: number;
  /** How far the newest picture has blended over the last, and the colours over the ink, 0–1. */
  swap: number;
  imaged: number;
  /** The page's ink, and how strongly it shows before anything of the picture is known. */
  ink: Rgba01;
  /** 1 for the full motion; 0 with reduced motion: the dots keep still. */
  motion: number;
}

export interface MosaicPainter {
  /** Hands over a picture's colours at every level, as `layout.atlas` lays them; the last ones become the ones it blends from. */
  setColours: (colours: Uint8Array, layout: MosaicLayout) => void;
  /** Hands over the picture sharp at the canvas size. */
  setSharp: (sharp: HTMLCanvasElement) => void;
  /** Draws one frame; false once the browser has taken the context away. */
  draw: (scene: MosaicScene) => boolean;
  /** Lets go of everything on the graphics card. */
  dispose: () => void;
}

const QUAD_CORNERS = 4;
/** Texture units: the newest picture's colours, the last one's, the sharp picture. */
const UNIT = { image: 0, previous: 1, sharp: 2 } as const;
/** One clear pixel: what every texture holds until its picture arrives. */
const CLEAR_PIXEL = new Uint8Array([0, 0, 0, 0]);

export function createMosaicPainter(
  canvas: HTMLCanvasElement,
): MosaicPainter | undefined {
  const gl = canvas.getContext("webgl", { premultipliedAlpha: true, antialias: false });
  if (!gl) return undefined;
  const program = compileProgram(gl, VERTEX, MOSAIC_FRAGMENT);
  if (!program) return undefined;
  const found = new Map<string, WebGLUniformLocation | null>();
  const at = (name: string) => {
    if (!found.has(name)) found.set(name, gl.getUniformLocation(program, name));
    return found.get(name) ?? null;
  };
  const setWaves = createWaveUniforms(gl, program);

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
  const textures = Object.values(UNIT).map((unit) => {
    const texture = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texImage2D(
      gl.TEXTURE_2D,
      0,
      gl.RGBA,
      1,
      1,
      0,
      gl.RGBA,
      gl.UNSIGNED_BYTE,
      CLEAR_PIXEL,
    );
    // Any size: no mipmaps, edges clamped (WebGL 1 asks both of it). Nearest, so a tile takes
    // exactly its own colour and the picture is drawn pixel for pixel.
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    return texture;
  });
  gl.useProgram(program);
  gl.uniform1i(at("uImage"), UNIT.image);
  gl.uniform1i(at("uPrevious"), UNIT.previous);
  gl.uniform1i(at("uSharp"), UNIT.sharp);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

  const bind = (unit: number) => {
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, textures[unit] ?? null);
  };
  const uploadColours = (unit: number, colours: Uint8Array, layout: MosaicLayout) => {
    bind(unit);
    gl.texImage2D(
      gl.TEXTURE_2D,
      0,
      gl.RGBA,
      layout.atlas.width,
      layout.atlas.height,
      0,
      gl.RGBA,
      gl.UNSIGNED_BYTE,
      colours,
    );
  };

  /** The levels as the shader reads them: tile sizes, first rows and counts, a slot a level. */
  const tiles = new Float32Array(MAX_LEVELS);
  const rows = new Float32Array(MAX_LEVELS);
  const counts = new Float32Array(MAX_LEVELS * 2);
  const setLayout = (layout: MosaicLayout) => {
    layout.levels.forEach((level, index) => {
      tiles[index] = level.tile;
      rows[index] = level.row;
      counts.set([level.columns, level.rows], index * 2);
    });
    gl.uniform1i(at("uLevels"), layout.levels.length);
    gl.uniform1fv(at("uTile"), tiles);
    gl.uniform1fv(at("uRow"), rows);
    gl.uniform2fv(at("uTiles"), counts);
    gl.uniform2f(at("uAtlas"), layout.atlas.width, layout.atlas.height);
  };
  let last: Uint8Array | undefined;

  let lost = false;
  const onLost = (event: Event) => {
    event.preventDefault();
    lost = true;
  };
  canvas.addEventListener("webglcontextlost", onLost);

  return {
    setColours(colours, layout) {
      // The last picture's colours, for the new one to blend over; the first blends over itself.
      const previous = last?.length === colours.length ? last : colours;
      uploadColours(UNIT.previous, previous, layout);
      uploadColours(UNIT.image, colours, layout);
      last = colours;
    },
    setSharp(sharp) {
      bind(UNIT.sharp);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, sharp);
    },
    draw(scene) {
      if (lost || gl.isContextLost()) return false;
      if (canvas.width !== scene.width || canvas.height !== scene.height) {
        canvas.width = scene.width;
        canvas.height = scene.height;
      }
      gl.viewport(0, 0, scene.width, scene.height);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform2f(at("uSize"), scene.width, scene.height);
      gl.uniform1f(at("uTime"), scene.time);
      gl.uniform1f(at("uDensity"), scene.density);
      setLayout(scene.layout);
      gl.uniform2f(at("uTravel"), ...scene.travel);
      gl.uniform4f(at("uSource"), ...scene.source);
      gl.uniform1f(at("uProgress"), scene.progress);
      gl.uniform1f(at("uAppear"), scene.appear);
      gl.uniform1f(at("uMelt"), scene.melt);
      gl.uniform1f(at("uSwap"), scene.swap);
      gl.uniform1f(at("uImaged"), scene.imaged);
      gl.uniform4f(at("uInk"), ...scene.ink);
      gl.uniform1f(at("uMotion"), scene.motion);
      setWaves(scene);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, QUAD_CORNERS);
      return true;
    },
    dispose() {
      canvas.removeEventListener("webglcontextlost", onLost);
      textures.forEach((texture) => {
        gl.deleteTexture(texture);
      });
      gl.deleteBuffer(corners);
      gl.deleteProgram(program);
    },
  };
}

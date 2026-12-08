/**
 * createScanPainter: draws Scan material on the graphics card (lib/scan-shader) into a canvas, a
 * frame from the scene it is handed: the grid, the waves, the colours. Where WebGL is missing it
 * returns nothing and the surface stays plain. `createWaveUniforms` hands the waves to any program
 * whose shader takes `SCAN_WAVES` (lib/mosaic-gl uses it too).
 * Docs: https://airflib.com/docs/lib#scan-gl
 */
import { compileProgram, VERTEX } from "./gl-program";
import { MAX_WAVES, SCAN_FRAGMENT } from "./scan-shader";

/**
 * One wave: where it began (canvas px) and when (s), its own unevenness, and its shape as shares of
 * a tap's: strength (1 a tap; below, a ripple, which leaves no glow or lingering colour), the
 * breadth of its front and its life.
 */
export interface ScanWave {
  x: number;
  y: number;
  start: number;
  seed: number;
  strength: number;
  band: number;
  life: number;
}

/** A colour and its opacity, 0–1 each. */
export type Rgba01 = readonly [number, number, number, number];

/** The waves of one frame, and how every one of them spreads. */
export interface ScanWaves {
  /** Now, in s, on the clock the waves' `start` is on. */
  time: number;
  waves: readonly ScanWave[];
  /** How fast a wave spreads, in canvas px a second, and how broad its front is, in canvas px. */
  speed: number;
  band: number;
  /** How long a wave's colour takes to fade, in s. */
  life: number;
}

export interface ScanScene extends ScanWaves {
  /** Canvas px. */
  width: number;
  height: number;
  /** A pixel's cell, in canvas px. */
  cell: number;
  dot: Rgba01;
  wave: Rgba01;
}

export interface ScanPainter {
  draw: (scene: ScanScene) => void;
  dispose: () => void;
}

const QUAD_CORNERS = 4;
/** Floats per wave: where, when, how uneven. */
const WAVE_FLOATS = 4;

export function createScanPainter(canvas: HTMLCanvasElement): ScanPainter | undefined {
  const gl = canvas.getContext("webgl", { premultipliedAlpha: true, antialias: false });
  if (!gl) return undefined;
  const program = compileProgram(gl, VERTEX, SCAN_FRAGMENT);
  if (!program) return undefined;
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
  const at = (name: string) => gl.getUniformLocation(program, name);
  const setWaves = createWaveUniforms(gl, program);

  return {
    draw(scene) {
      if (canvas.width !== scene.width || canvas.height !== scene.height) {
        canvas.width = scene.width;
        canvas.height = scene.height;
      }
      gl.viewport(0, 0, scene.width, scene.height);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform2f(at("uSize"), scene.width, scene.height);
      gl.uniform1f(at("uCell"), scene.cell);
      gl.uniform1f(at("uTime"), scene.time);
      setWaves(scene);
      gl.uniform4f(at("uDot"), ...scene.dot);
      gl.uniform4f(at("uWave"), ...scene.wave);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, QUAD_CORNERS);
    },
    dispose() {
      gl.deleteBuffer(corners);
      gl.deleteProgram(program);
    },
  };
}

/**
 * Sets the uniforms `SCAN_WAVES` declares, on the program in use: the newest `MAX_WAVES` waves,
 * packed, and how they spread. Made once per program: it finds the uniforms then, and the arrays
 * it packs into are its own.
 */
export function createWaveUniforms(
  gl: WebGLRenderingContext,
  program: WebGLProgram,
): (frame: ScanWaves) => void {
  const at = (name: string) => gl.getUniformLocation(program, name);
  const uniform = {
    count: at("uCount"),
    waves: at("uWaves"),
    shapes: at("uShapes"),
    speed: at("uSpeed"),
    band: at("uBand"),
    life: at("uLife"),
  };
  const packed = new Float32Array(MAX_WAVES * WAVE_FLOATS);
  const shapes = new Float32Array(MAX_WAVES * WAVE_FLOATS);
  return (frame) => {
    const waves = frame.waves.slice(-MAX_WAVES);
    gl.uniform1i(uniform.count, waves.length);
    packed.fill(0);
    shapes.fill(1);
    waves.forEach((wave, index) => {
      packed.set([wave.x, wave.y, wave.start, wave.seed], index * WAVE_FLOATS);
      shapes.set([wave.strength, wave.band, wave.life, 0], index * WAVE_FLOATS);
    });
    gl.uniform4fv(uniform.waves, packed);
    gl.uniform4fv(uniform.shapes, shapes);
    gl.uniform1f(uniform.speed, frame.speed);
    gl.uniform1f(uniform.band, frame.band);
    gl.uniform1f(uniform.life, frame.life);
  };
}

/**
 * createFogPainter: draws a drop of clear glass with fog inside it, on the graphics card, into a
 * canvas. The glass is a thin shell with a clean edge, clear enough that what is behind it shows,
 * with a soft sheen where the light falls on it; inside it sits a core of fog, one colour and its
 * near shades, soft-edged all round and slowly folding, like something alive kept in a jar. The
 * core never touches the wall. Where the picture is blurred it has grain, as a photograph does;
 * where it is plain it has none. The drop's place, size, lean and colour are handed in with every
 * frame, so it can move with whatever it carries, and the core lags behind a drop that moves.
 * Where WebGL is missing it returns nothing, and the caller's own plain disc shows instead; the
 * same disc shows while the browser has taken the context away, until it gives it back.
 * It is long because most of it is one shader, kept beside the uniforms it reads and the calls
 * that set them: the three lists have to agree.
 * Docs: https://airflib.com/docs/lib#fog-gl
 */
import { compileProgram, VERTEX } from "./gl-program";

/** One frame of the fog. Places and sizes are shares of the canvas: 0–1 across and down. */
export interface FogScene {
  /** Canvas px. */
  width: number;
  height: number;
  /**
   * How far the fog has churned: seconds at its own pace, so it runs faster or slower than the
   * clock. The caller adds it up, so a change of pace never makes the fog jump.
   */
  churn: number;
  /** The drop's middle, and half its width and height. */
  middle: readonly [number, number];
  radii: readonly [number, number];
  /** Its lean, in degrees clockwise, and how far it slumps (wider below its middle). */
  tilt: number;
  sag: number;
  /** Its colour, each part 0–1. */
  color: readonly [number, number, number];
  /** Where the fog inside is, measured from the drop's middle: it trails a drop that moves. */
  wake: readonly [number, number];
  /** The core of fog: how much of the drop it fills, 0–1, and how far below the middle it sits. */
  core: number;
  coreDrop: number;
  /** How far the fog has streamed, across and down, and how rough its folds are (1 its own). */
  flow: readonly [number, number];
  rough: number;
  /** How strong the grain is, 0–1. */
  grain: number;
}

interface FogPainter {
  /** Draws one frame; false while the browser has taken the context away, and nothing is drawn. */
  draw: (scene: FogScene) => boolean;
  /** Lets go of everything on the graphics card, the context included. */
  dispose: () => void;
}

const QUAD_CORNERS = 4;
const HALF_TURN_DEGREES = 180;

/**
 * Per pixel: how far it is from the drop's middle, in the drop's own turned and scaled space, so
 * 1 is its wall. The core is measured the same way from where the drop was a moment ago (its
 * `wake`), so it trails a drop that moves; its edge is pushed in and out by slow noise and fades
 * over a wide band, inside the wall. The glass has a clean edge and keeps its own pale colour
 * whatever the core's. It is lit like a solid thing: a pale band on the lit side of its rim, a
 * deeper tone on the far side, a soft glow low inside, and a faint pool of the fog's colour under
 * it. Grain is a still speck per pixel, only as strong as the picture is blurred there.
 * The plain 0.0, 0.5, 1.0 and 2.0 below are arithmetic (centring a 0–1 value, a share and the rest
 * of it), not settings; every number that shapes the look has a name.
 */
const FOG_FRAGMENT = `
precision highp float;
varying vec2 vUv;
uniform float uChurn;
uniform vec2 uMiddle;
uniform vec2 uRadii;
uniform vec2 uLean;
uniform float uSag;
uniform vec3 uColor;
uniform vec2 uWake;
uniform float uGrain;
uniform float uCore;
uniform float uCoreDrop;
uniform vec2 uFlow;
uniform float uRough;

// The drop: how square its outline is (2 a circle, higher ever more of a box), how soft its edge
// is, in its own radii, and how much wider a slumping one is at its foot for each unit of sag.
const float SQUARENESS = 2.6;
const float EDGE = 0.012;
const float SAG_WIDENS = 0.24;
// The light comes from up and to the left.
const vec2 LIGHT = vec2(-0.6, -0.8);

// Noise: a hash per grid cell, smoothed between cells, in three layers, each finer and shifted so
// their grids never line up. The layers count a half, a quarter and an eighth: their total puts
// the sum back in 0–1.
const vec2 HASH_STEP = vec2(127.1, 311.7);
const float HASH_SPREAD = 43758.5453;
const int OCTAVES = 3;
const float OCTAVE_FINER = 2.03;
const float OCTAVE_SHIFT = 17.0;
const float OCTAVES_TOTAL = 0.875;
// The speck hash: integer-free, so it does not band on whole pixels as a sine does.
const float SPECK_SCALE = 0.1031;
const float SPECK_MIX = 33.33;
// The grey axis of colour space, one unit long: a hue turns about it.
const vec3 GREY_AXIS = vec3(0.57735);

// The core is read as if on a ball, stretched this much more towards its rim, so it turns in depth.
const float BALL_STRETCH = 0.55;
// Two slow fields push the fog about: their scale, where the second one starts, and how fast each
// drifts as the fog churns.
const float PUSH_SCALE = 1.2;
const vec2 PUSH_DRIFT = vec2(0.11, 0.04);
const vec2 PUSH_OTHER_FROM = vec2(5.2, 1.3);
const vec2 PUSH_OTHER_DRIFT = vec2(-0.08, 0.09);
// How hard the fields push even in the smoothest mood; each unit of roughness adds one.
const float SHOVE_CALM = 0.7;
// The lumps (which set the core's edge and its deeper colour) and the folds (its paler colour):
// their scale, drift, and where the folds start; the folds are pushed a little less.
const float LUMP_SCALE = 1.4;
const vec2 LUMP_DRIFT = vec2(0.05, 0.0);
const float FOLD_SCALE = 1.9;
const float FOLD_SHOVE = 0.9;
const vec2 FOLD_FROM = vec2(7.0, 0.0);
const vec2 FOLD_DRIFT = vec2(0.0, -0.05);
// A mood rougher than the fog's own tears its edges: this much for each unit over, in fine noise
// at these scales, pushed this hard and drifting this fast.
const float TATTERS = 0.16;
const float LUMP_TATTER_SCALE = 5.5;
const float FOLD_TATTER_SCALE = 6.5;
const float TATTER_PUSH = 3.0;
const float LUMP_TATTER_DRIFT = 0.3;
const float FOLD_TATTER_DRIFT = 0.25;
// The lumps push the core's edge in and out by this share; it is dense out to the first distance
// and gone by the second, which lies past the wall's: a band of clear glass stays between them.
const float CORE_WOBBLE = 0.3;
const float CORE_DENSE_TO = 0.55;
const float CORE_GONE_AT = 1.2;

// The fog's colours: how bright each channel looks, how much stronger than the mood's own colour
// its middle is and how much darker, and its two neighbours on the colour wheel: a deeper one
// (turned this far, in radians, and darkened) and a paler one (turned the other way and whitened).
const vec3 LUMA = vec3(0.3, 0.59, 0.11);
const float RICHER = 2.0;
const float RICH_SHADE = 0.94;
const float DEEPER_TURN = 0.4;
const float DEEPER_SHADE = 0.76;
const float PALER_TURN = -0.32;
const float PALER_WHITE = 0.22;
// Where in the lumps the deeper colour comes in, and in the folds the paler one.
const vec2 DEEPER_BAND = vec2(0.34, 0.66);
const vec2 PALER_BAND = vec2(0.5, 0.78);

// The glass: its rim begins this far out; its own colour, and how much of the fog's it takes.
const float RIM_FROM = 0.62;
const vec3 GLASS = vec3(0.96, 0.97, 0.99);
const float GLASS_TINT = 0.22;
// Light and shade on it: the lit band, the far side's depth and how much of it shows, and a glint
// round its very edge, from this far out.
const float LIT_BAND = 0.34;
const float SHADE_DEPTH = 0.45;
const float SHADE_BAND = 0.35;
const float EDGE_GLINT = 0.1;
const float EDGE_GLINT_FROM = 0.9;
// The glow low inside: from the middle down, fading out towards the wall, this strong.
const vec2 GLOW_BAND = vec2(0.05, 0.9);
const float GLOW_FADES_FROM = 0.7;
const float GLOW = 0.18;
// How see-through the glass is where it has no fog, and how much more at the rim.
const float GLASS_ALPHA = 0.2;
const float RIM_ALPHA = 0.2;
// The pool under it: how far out it reaches, from how low on the drop it starts, how strong it
// is, and how far its colour is greyed.
const float POOL_REACH = 1.5;
const float POOL_BELOW = 0.25;
const float POOL = 0.22;
const vec3 POOL_GREY = vec3(0.5);
const float POOL_GREYED = 0.25;
// Grain: a quiet tooth everywhere on the drop, and this much more where it is blurred.
const float GRAIN_PLAIN = 0.1;
const float GRAIN_IN_BLUR = 0.34;
// The smallest distance from the middle a direction is taken from, so the middle never divides by 0.
const float NEAR_MIDDLE = 0.0001;

float hash(vec2 p) {
  return fract(sin(dot(p, HASH_STEP)) * HASH_SPREAD);
}

// A speck per pixel with no pattern across the screen: no sines, which band on whole pixels.
float speckAt(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * SPECK_SCALE);
  p3 += dot(p3, p3.yzx + SPECK_MIX);
  return fract((p3.x + p3.y) * p3.z);
}

float noise(vec2 p) {
  vec2 cell = floor(p);
  vec2 f = fract(p);
  // Smoothstep's curve, so the cells meet without a crease.
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash(cell), hash(cell + vec2(1.0, 0.0)), f.x),
    mix(hash(cell + vec2(0.0, 1.0)), hash(cell + vec2(1.0, 1.0)), f.x),
    f.y
  );
}

float fog(vec2 p) {
  float sum = 0.0;
  float share = 0.5;
  for (int octave = 0; octave < OCTAVES; octave++) {
    sum += share * noise(p);
    p = p * OCTAVE_FINER + OCTAVE_SHIFT;
    share *= 0.5;
  }
  return sum / OCTAVES_TOTAL;
}

// A colour with its hue turned by an angle, its lightness and strength kept: a clean neighbour of
// it on the colour wheel, where mixing channels would only grey it.
vec3 turnHue(vec3 color, float angle) {
  return color * cos(angle) + cross(GREY_AXIS, color) * sin(angle)
    + GREY_AXIS * dot(GREY_AXIS, color) * (1.0 - cos(angle));
}

float roundness(vec2 q) {
  return pow(pow(abs(q.x), SQUARENESS) + pow(abs(q.y), SQUARENESS), 1.0 / SQUARENESS);
}

// How blurred a blend is where it is half-way, 0–1: a share times the rest of it peaks at a
// quarter.
float halfway(float share) {
  return 4.0 * share * (1.0 - share);
}

void main() {
  vec2 from = vUv - uMiddle;
  vec2 turned = vec2(from.x * uLean.x + from.y * uLean.y, from.y * uLean.x - from.x * uLean.y);
  vec2 q = turned / uRadii;
  q.x /= 1.0 + uSag * SAG_WIDENS * q.y;
  float far = roundness(q);
  float inside = 1.0 - smoothstep(1.0 - EDGE, 1.0 + EDGE, far);

  // The core: fog with a wide soft edge, trailing the drop that carries it. All the blur in the
  // picture is here. It is read as if on a ball, stretched towards its rim, so it turns in depth.
  vec2 c = q - uWake / uRadii - vec2(0.0, uCoreDrop);
  float depth = sqrt(max(1.0 - dot(c, c), 0.0));
  vec2 ball = c * (1.0 + BALL_STRETCH * (1.0 - depth));
  // It does not drift, it folds: each field is read from a place another slow field has pushed
  // it to, so the colours wind into each other as clouds do.
  // It streams the way its mood sends it (the whole field slides that way), and the rougher the
  // mood, the harder the fields push each other about and the finer the tatters at their edges.
  vec2 stream = ball - uFlow;
  vec2 push = vec2(
    fog(stream * PUSH_SCALE + PUSH_DRIFT * uChurn),
    fog(stream * PUSH_SCALE + PUSH_OTHER_FROM + PUSH_OTHER_DRIFT * uChurn)
  ) - 0.5;
  float shove = SHOVE_CALM + uRough;
  float tatters = max(uRough - 1.0, 0.0) * TATTERS;
  float lumps = fog(stream * LUMP_SCALE + push * shove + LUMP_DRIFT * uChurn);
  float folds = fog(stream * FOLD_SCALE + push.yx * shove * FOLD_SHOVE + FOLD_FROM + FOLD_DRIFT * uChurn);
  lumps += (noise(stream * LUMP_TATTER_SCALE + push * TATTER_PUSH + uChurn * LUMP_TATTER_DRIFT) - 0.5) * tatters;
  folds += (noise(stream * FOLD_TATTER_SCALE - push * TATTER_PUSH - uChurn * FOLD_TATTER_DRIFT) - 0.5) * tatters;
  float coreFar = roundness(c) / (uCore + (lumps - 0.5) * CORE_WOBBLE);
  // It fills most of the drop and is dense through its middle, then fades over a wide soft
  // band, so a shell of clear glass is left between it and the wall.
  float core = 1.0 - smoothstep(CORE_DENSE_TO, CORE_GONE_AT, coreFar);
  // Its colours: the mood's own, vivid, between two neighbours of it on the colour wheel, a
  // deeper one to one side and a lighter one to the other, as green lies between teal and lime.
  float light = dot(uColor, LUMA);
  vec3 rich = clamp(mix(vec3(light), uColor, RICHER) * RICH_SHADE, 0.0, 1.0);
  vec3 deeper = turnHue(rich, DEEPER_TURN) * DEEPER_SHADE;
  vec3 paler = mix(turnHue(rich, PALER_TURN), vec3(1.0), PALER_WHITE);
  float toDeeper = smoothstep(DEEPER_BAND.x, DEEPER_BAND.y, lumps);
  float toPaler = smoothstep(PALER_BAND.x, PALER_BAND.y, folds);
  vec3 fogColor = mix(mix(rich, deeper, toDeeper), paler, toPaler);
  // Where one colour of the fog melts into another is blur too.
  float seams = max(halfway(toDeeper), halfway(toPaler)) * core;

  // The glass: a thin shell with a clean edge, clear enough that what is behind it shows, with a
  // breath of the fog's colour in it and no whiteness of its own. A mood colours the fog, not
  // the glass.
  float rim = smoothstep(RIM_FROM, 1.0, far);
  vec3 glass = mix(GLASS, rich, GLASS_TINT);
  vec3 color = mix(glass, fogColor, core);

  // Light and shade, as on a solid thing lit from up and to the left. The lit side of the rim is
  // a pale band; the far side is deeper in the drop's own colour, never black; and low inside,
  // light that has come through the drop gathers into a soft glow.
  vec2 outward = q / max(far, NEAR_MIDDLE);
  float lit = max(dot(outward, LIGHT), 0.0);
  float shaded = max(dot(outward, -LIGHT), 0.0);
  color = mix(color, vec3(1.0), rim * lit * LIT_BAND);
  // The far side is a little deeper in the fog's own colour; a thin wall of glass has no grey
  // in it, and its very edge catches the light all the way round.
  color = mix(color, mix(glass, rich, SHADE_DEPTH), rim * shaded * SHADE_BAND);
  color += EDGE_GLINT * smoothstep(EDGE_GLINT_FROM, 1.0, far);
  float glow = smoothstep(GLOW_BAND.x, GLOW_BAND.y, q.y) * (1.0 - smoothstep(GLOW_FADES_FROM, 1.0, far));
  color = mix(color, vec3(1.0), glow * GLOW * (1.0 - core));
  float alpha = inside * mix(GLASS_ALPHA + RIM_ALPHA * rim, 1.0, core);

  // Under it, what it lays on what it stands over: light that has come through coloured fog, so
  // a faint soft pool of that colour, not a grey shadow.
  float pool = (1.0 - inside) * smoothstep(POOL_REACH, 1.0, far) * smoothstep(POOL_BELOW, 1.0, outward.y) * POOL;
  color = mix(mix(rich, POOL_GREY, POOL_GREYED), color, inside);
  alpha = max(alpha, pool);

  // Grain, as a photograph has it: still and fine, a quiet tooth over the whole drop and more
  // of it in the blur (the fog's fade, and the seams between its colours), where it gives the
  // fade a texture. It never flickers.
  float blur = sqrt(max(halfway(core), seams));
  float speck = speckAt(gl_FragCoord.xy) - 0.5;
  color *= 1.0 + speck * uGrain * (GRAIN_PLAIN + GRAIN_IN_BLUR * blur) * inside;

  gl_FragColor = vec4(clamp(color, 0.0, 1.0) * alpha, alpha);
}`;

/** The shader's inputs, one for each part of a scene. */
const UNIFORMS = [
  "uChurn",
  "uMiddle",
  "uRadii",
  "uLean",
  "uSag",
  "uColor",
  "uWake",
  "uGrain",
  "uCore",
  "uCoreDrop",
  "uFlow",
  "uRough",
] as const;

type Uniform = (typeof UNIFORMS)[number];

/** What a context needs to draw the fog: made once, and again if a lost context comes back. */
interface FogProgram {
  program: WebGLProgram;
  corners: WebGLBuffer;
  /** Each input's place, looked up once: a lookup by name is a string search in the driver. */
  places: ReadonlyMap<Uniform, WebGLUniformLocation | null>;
}

/**
 * A painter for the canvas, or nothing where WebGL is missing. The browser may take a context
 * away at any time (a reset graphics card, too many canvases on the page): `onDrawable(false)`
 * says so, and the caller shows its own disc; `onDrawable(true)` says it is back and drawing
 * again, and the caller should draw a frame. A disposed painter has let its context go, and the
 * canvas never draws again: give the next painter a canvas of its own.
 */
export function createFogPainter(
  canvas: HTMLCanvasElement,
  onDrawable: (drawable: boolean) => void,
): FogPainter | undefined {
  const gl = canvas.getContext("webgl", { premultipliedAlpha: true, antialias: false });
  if (!gl) return undefined;
  let fog = buildFog(gl);
  if (!fog) return undefined;

  // Without preventDefault the browser never gives a lost context back.
  const lost = (event: Event) => {
    event.preventDefault();
    fog = undefined;
    onDrawable(false);
  };
  const restored = () => {
    fog = buildFog(gl);
    if (fog) onDrawable(true);
  };
  canvas.addEventListener("webglcontextlost", lost);
  canvas.addEventListener("webglcontextrestored", restored);

  return {
    draw(scene) {
      if (!fog) return false;
      if (canvas.width !== scene.width || canvas.height !== scene.height) {
        canvas.width = scene.width;
        canvas.height = scene.height;
      }
      const { places } = fog;
      const at = (name: Uniform) => places.get(name) ?? null;
      const lean = (scene.tilt * Math.PI) / HALF_TURN_DEGREES;
      gl.viewport(0, 0, scene.width, scene.height);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform1f(at("uChurn"), scene.churn);
      gl.uniform2f(at("uMiddle"), ...scene.middle);
      gl.uniform2f(at("uRadii"), ...scene.radii);
      gl.uniform2f(at("uLean"), Math.cos(lean), Math.sin(lean));
      gl.uniform1f(at("uSag"), scene.sag);
      gl.uniform3f(at("uColor"), ...scene.color);
      gl.uniform2f(at("uWake"), ...scene.wake);
      gl.uniform1f(at("uGrain"), scene.grain);
      gl.uniform1f(at("uCore"), scene.core);
      gl.uniform1f(at("uCoreDrop"), scene.coreDrop);
      gl.uniform2f(at("uFlow"), ...scene.flow);
      gl.uniform1f(at("uRough"), scene.rough);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, QUAD_CORNERS);
      return true;
    },
    dispose() {
      canvas.removeEventListener("webglcontextlost", lost);
      canvas.removeEventListener("webglcontextrestored", restored);
      if (fog) {
        gl.deleteBuffer(fog.corners);
        gl.deleteProgram(fog.program);
        fog = undefined;
      }
      // A page holds only so many live contexts; waiting for the garbage collector to free this
      // one can push out a context another drawing still needs.
      gl.getExtension("WEBGL_lose_context")?.loseContext();
    },
  };
}

/** Compiles the fog's program and fills its quad; nothing if the browser refuses. */
function buildFog(gl: WebGLRenderingContext): FogProgram | undefined {
  const program = compileProgram(gl, VERTEX, FOG_FRAGMENT);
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
  const places = new Map(
    UNIFORMS.map((name) => [name, gl.getUniformLocation(program, name)] as const),
  );
  return { program, corners, places };
}

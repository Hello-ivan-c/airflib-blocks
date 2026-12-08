/**
 * scanShader: the GLSL that draws Scan material (lib/scan-gl runs it). The surface is a fine grid of
 * small square pixels. A tap sends a broad wave of colour out from that point: the pixels it passes
 * take its colour each with its own chance, so the front is grainy, as if dithered, and the colour
 * lingers behind it before fading. Where it was tapped, a cluster of pixels glows, dense in the
 * middle and sparse at its rim, and dies down. A pointer or finger drawn across it leaves ripples:
 * the same waves, small, faint and quick, as on water. What the page tells the shader of its
 * waves is `SCAN_WAVES`, a piece another shader takes too (lib/mosaic-shader draws its own waves
 * from the same uniforms).
 * Docs: https://airflib.com/docs/lib#scan-shader
 */

/** The most waves drawn at once, taps and ripples together; a new one past this replaces the oldest. */
export const MAX_WAVES = 24;

/**
 * The waves as any fragment shader is told of them: the uniforms lib/scan-gl's `createWaveUniforms`
 * sets. The shader that takes them loops over the waves itself, so the arrays are indexed by the
 * loop, as WebGL 1 requires.
 */
export const SCAN_WAVES = `
#define MAX_WAVES ${String(MAX_WAVES)}
// How many waves there are, and each one's start: where (xy, canvas px), when (z, s), its own
// unevenness (w).
uniform int uCount;
uniform vec4 uWaves[MAX_WAVES];
// Per wave: its strength (1 a tap), its front's breadth and its life, as shares of a tap's.
uniform vec4 uShapes[MAX_WAVES];
// A tap's wave: how fast it spreads (canvas px a second), how broad its front is (canvas px) and
// how long it lives (s).
uniform float uSpeed;
uniform float uBand;
uniform float uLife;`;

export const SCAN_FRAGMENT = `
precision highp float;
varying vec2 vUv;
uniform vec2 uSize;
uniform float uCell;
uniform float uTime;
uniform vec4 uDot;
uniform vec4 uWave;
${SCAN_WAVES}

// A pixel's three fixed random numbers, 0–1.
float hash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
}

// How strongly one wave colours a point, 0–1 (x), and how much it glows there (y): the glow is a
// cluster where it was tapped, about spotRadius across, dense in the middle and sparse at its rim.
vec2 scanWave(vec4 wave, vec4 shape, vec2 point, float time, float spotRadius) {
  float age = time - wave.z;
  if (age < 0.0) return vec2(0.0);
  float band = uBand * shape.y;
  float life = uLife * shape.z;
  vec2 away = point - wave.xy;
  float dist = length(away);
  float angle = atan(away.y, away.x);
  // An uneven front: a few slow lobes, so it spreads as a blot, not a circle.
  float uneven = sin(angle * 3.0 + wave.w) * 0.5 + sin(angle * 7.0 + wave.w * 1.7) * 0.25;
  float front = age * uSpeed + uneven * band * 0.6;
  float behind = clamp((front - dist) / band, 0.0, 1.0) * step(0.99, shape.x);
  float ring = exp(-pow((dist - front) / (band * 0.5), 2.0));
  float fade = exp(-age / life);
  float colour = (ring * 0.9 + behind * 0.45) * fade * shape.x;
  // A tap's only.
  float spot = exp(-pow(dist / spotRadius, 2.0)) * exp(-age / (life * 0.45));
  return vec2(colour, spot * step(0.99, shape.x));
}

void main() {
  vec2 p = vUv * uSize;
  vec2 cell = floor(p / uCell);
  vec2 local = fract(p / uCell) - 0.5;
  vec2 centre = (cell + 0.5) * uCell;
  float chance = hash(cell);
  float flicker = hash(cell + 17.0);

  // How strongly the waves colour this pixel, 0–1, and how much it glows.
  float colour = 0.0;
  float glow = 0.0;
  for (int i = 0; i < MAX_WAVES; i++) {
    if (i >= uCount) break;
    vec2 hit = scanWave(uWaves[i], uShapes[i], centre, uTime, uCell * 7.0);
    colour = max(colour, hit.x);
    glow = max(glow, hit.y);
  }

  // Each pixel takes the colour with its own chance: a grainy, dithered front.
  float lit = step(chance, colour);
  float hot = step(chance, glow);
  vec4 ink = mix(uDot, uWave, max(lit, hot));
  ink.a = mix(uDot.a, uWave.a * (0.55 + 0.45 * flicker), max(lit, hot));
  // A lit pixel is a little bigger; a glowing one bigger still.
  float half_ = 0.22 + 0.06 * lit + 0.12 * hot;
  float edge = 0.5 / uCell;
  vec2 inside = smoothstep(vec2(half_ + edge), vec2(half_ - edge), abs(local));
  float alpha = inside.x * inside.y * ink.a;
  gl_FragColor = vec4(ink.rgb * alpha, alpha);
}`;

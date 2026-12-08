/**
 * mosaicShader: the GLSL that develops a picture out of a field of small dots (lib/mosaic-gl runs
 * it), as a progressive image does: each dot shows the picture's colour at the detail it has come
 * to, a small blurred picture at first and finer as the progress climbs, each rise travelling
 * across from a side or corner as a wave; what detail it does not have yet is hidden in the blur.
 * A new picture (the next pass of a generation) blends over the last. A wave walks across the
 * dots, swelling and shrinking them. Before anything of the picture is known they are the page's
 * ink, faint. At the end, from the same side or corner, the dots swell until they merge, each
 * showing the sharp picture inside it (`uMelt`). While it loads, a tap sends a wave through the
 * dots, swelling them, its outline a different blot each time; held, it is a steady source of rings.
 * The waves come in through `SCAN_WAVES` (lib/scan-shader), the uniforms Scan material's do.
 * Docs: https://airflib.com/docs/lib#mosaic-shader
 */
import { MAX_LEVELS } from "./mosaic-picture";
import { SCAN_WAVES } from "./scan-shader";

/** How long the dots take to fade in, and the picture to come into focus, in s. */
export const APPEAR_S = 0.7;
export const MELT_S = 0.9;
/** How much later the outermost dots fade in and come into focus, as shares of that time. */
export const APPEAR_SPREAD = 0.6;
export const MELT_SPREAD = 1.0;
/** How big a dot grows to merge with its neighbours, as a share of the cell: past half its
 * diagonal (0.707), so not a corner is left uncovered. */
const MERGED = 0.74;
/** How many rings a held press sends a second. */
const RINGS_PER_S = 2.4;
/** How much a tap's wave swells the dots it passes, as a share of the spacing. */
const RIPPLE_SWELL = 0.26;
/** How far the field of dots runs past each edge, in CSS px. */
const BLEED_PX = 4;
/** How far the detail at the far side lags the start's, as a share of the progress. */
const DETAIL_LAG = 0.6;
/** How late the fine detail comes: the power the progress is raised to before it sets the detail. */
const DETAIL_LATE = 1.8;
/** When the picture is in focus everywhere, in s after it began. */
export const MELT_DONE_S = MELT_S * (1 + MELT_SPREAD);

/** Decimals a number keeps written into GLSL. */
const GLSL_DIGITS = 4;
const glsl = (value: number) => value.toFixed(GLSL_DIGITS);

export const MOSAIC_FRAGMENT = `
precision highp float;
#define MAX_LEVELS ${String(MAX_LEVELS)}
varying vec2 vUv;
uniform vec2 uSize;
uniform float uTime;
uniform float uDensity;
// The levels of detail, finest (a tile a dot) first: tile in canvas px, first atlas row, and
// tiles across and down; and the atlas's size.
uniform int uLevels;
uniform float uTile[MAX_LEVELS];
uniform float uRow[MAX_LEVELS];
uniform vec2 uTiles[MAX_LEVELS];
uniform vec2 uAtlas;
// The picture's colours at every level, the last picture's, and how far the new one has blended
// over it, 0–1; how far the colours have come in over the ink, 0–1; the sharp picture.
uniform sampler2D uImage;
uniform sampler2D uPrevious;
uniform float uSwap;
uniform float uImaged;
uniform sampler2D uSharp;
uniform vec4 uInk;
// How far the picture has come, 0–1, smoothed; how long ago the dots began to fade in and the
// picture to come into focus, in s (below 0, not yet).
uniform float uProgress;
uniform float uAppear;
uniform float uMelt;
uniform float uMotion;
// Which way it all travels: a unit vector, y down.
uniform vec2 uTravel;
// A press held on the block: where, and when it went down and was let go (s).
uniform vec4 uSource;
${SCAN_WAVES}

// How far along the way it travels a point is: 0 at the side or corner it starts from, 1 at the
// opposite one.
float alongOf(vec2 point) {
  vec2 reach = uTravel * uSize;
  float low = min(0.0, reach.x) + min(0.0, reach.y);
  float high = max(0.0, reach.x) + max(0.0, reach.y);
  return clamp((dot(point, uTravel) - low) / max(high - low, 1.0), 0.0, 1.0);
}

// How far a stage that began \`since\` s ago has come for a point this far out, 0–1, eased.
float stage(float since, float length_, float spread, float away) {
  return smoothstep(0.0, 1.0, clamp(since / length_ - away * spread, 0.0, 1.0));
}

// One tile's colour at a level (its first atlas row, tiles across and down), the index kept
// inside the level, the new picture blended over the last.
vec3 tileColour(vec2 index, float row, vec2 tiles) {
  vec2 half_ = tiles * 0.5;
  vec2 kept = clamp(index, -half_, half_ - 1.0);
  vec2 uv = (vec2(kept.x + half_.x, row + kept.y + half_.y) + 0.5) / uAtlas;
  return mix(texture2D(uPrevious, uv).rgb, texture2D(uImage, uv).rgb, uSwap);
}

// The picture's colour around a point at one level, smoothed between the four nearest tiles as
// a small picture enlarged: soft, so the missing detail reads as blur, never as blocks.
vec3 smoothAt(vec2 point, float tile, float row, vec2 tiles) {
  vec2 at = (point - uSize * 0.5) / tile - 0.5;
  vec2 corner = floor(at);
  vec2 t = smoothstep(0.0, 1.0, at - corner);
  vec3 top = mix(tileColour(corner, row, tiles), tileColour(corner + vec2(1.0, 0.0), row, tiles), t.x);
  vec3 bottom = mix(tileColour(corner + vec2(0.0, 1.0), row, tiles),
                    tileColour(corner + vec2(1.0, 1.0), row, tiles), t.x);
  return mix(top, bottom, t.y);
}

// The picture's colour around a point at a level of detail between two levels, blended.
vec3 colourAt(vec2 point, float detail) {
  vec3 sum = vec3(0.0);
  float weights = 0.0;
  for (int level = 0; level < MAX_LEVELS; level++) {
    if (level >= uLevels) break;
    float weight = max(0.0, 1.0 - abs(float(level) - detail));
    if (weight <= 0.0) continue;
    sum += smoothAt(point, uTile[level], uRow[level], uTiles[level]) * weight;
    weights += weight;
  }
  return sum / max(weights, 0.0001);
}

// The sharp picture, softened by a blur this many px across: nine taps.
vec3 focused(vec2 point, float blur) {
  vec3 sum = texture2D(uSharp, point / uSize).rgb * 2.0;
  for (int i = 0; i < 8; i++) {
    float angle = float(i) * 0.7854;
    sum += texture2D(uSharp, (point + vec2(cos(angle), sin(angle)) * blur) / uSize).rgb;
  }
  return sum / 10.0;
}

// A tap's wave at a point, 0–1: a ring spreading from the tap with a soft wake behind it, dying
// away. Its outline is a blot, and a different one each tap: how many lobes, how deep and which way
// they turn come from the tap's own seed, and they keep turning as it spreads.
float swellAt(vec2 point) {
  float most = 0.0;
  for (int i = 0; i < MAX_WAVES; i++) {
    if (i >= uCount) break;
    vec4 wave = uWaves[i];
    float age = uTime - wave.z;
    if (age < 0.0) continue;
    vec2 away = point - wave.xy;
    float dist = length(away);
    float angle = atan(away.y, away.x);
    float seed = wave.w;
    float few = 2.0 + floor(fract(seed * 0.37) * 3.0);
    float many = 5.0 + floor(fract(seed * 0.71) * 4.0);
    float turn = (fract(seed * 0.53) - 0.5) * 3.0;
    float uneven = sin(angle * few + seed + age * turn) * (0.35 + 0.35 * fract(seed * 0.29))
                 + sin(angle * many - seed * 1.7 - age * turn * 0.6) * (0.1 + 0.2 * fract(seed * 0.61));
    float front = age * uSpeed + uneven * uBand * 0.7;
    float behind = clamp((front - dist) / uBand, 0.0, 1.0);
    float ring = exp(-pow((dist - front) / (uBand * 0.5), 2.0));
    most = max(most, (ring * 0.9 + behind * 0.45) * exp(-age / uLife));
  }
  return clamp(most, 0.0, 1.0);
}

// A held press at a point, 0–1: a steady source, rings leaving it evenly while it is held and
// travelling out at one speed, fading with distance. The ring passing a point now left the source
// a moment ago; it shows only if the press was held then. Its outline drifts as it is sent, so no
// two rings are quite alike.
float heldAt(vec2 point) {
  vec2 away = point - uSource.xy;
  float dist = length(away);
  float angle = atan(away.y, away.x);
  float sentAbout = uTime - dist / uSpeed;
  float uneven = sin(angle * 3.0 + sentAbout * 1.3) * 0.5
               + sin(angle * 5.0 - sentAbout * 2.1) * 0.25;
  float sent = uTime - (dist - uneven * uBand * 0.35) / uSpeed;
  float held = smoothstep(uSource.z, uSource.z + 0.25, sent)
             * (1.0 - smoothstep(uSource.w, uSource.w + 0.15, sent));
  float ring = pow(0.5 + 0.5 * sin(sent * 6.2832 * ${glsl(RINGS_PER_S)}), 3.0);
  return ring * held * exp(-(uTime - sent) / uLife);
}

void main() {
  vec2 p = vUv * uSize;
  // The dots run a little past every edge, so the outer rows are cut a touch, as a crop of a
  // larger field: as many as fit at the spacing asked, stretched a hair to land the same on all
  // four sides.
  float bleed = ${glsl(BLEED_PX)} * uDensity;
  vec2 field = uSize + 2.0 * bleed;
  vec2 fits = max(floor(field / uTile[0] + 0.5), 1.0);
  vec2 spacing = field / fits;
  float cell = min(spacing.x, spacing.y);
  vec2 centre = (floor((p + bleed) / spacing) + 0.5) * spacing - bleed;
  float along = alongOf(centre);

  // The dots appear, and the picture forms, from the side or corner it starts from.
  float shown = stage(uAppear, ${glsl(APPEAR_S)}, ${glsl(APPEAR_SPREAD)}, along);
  float melt = stage(uMelt, ${glsl(MELT_S)}, ${glsl(MELT_SPREAD)}, along);

  // Each rise of the progress travels across as a wave: the detail here lags the start by how far
  // along it is, so the dots near the start sharpen first.
  float reached = clamp(uProgress * (1.0 + ${glsl(DETAIL_LAG)}) - along * ${glsl(DETAIL_LAG)}, 0.0, 1.0);
  float coarsest = float(uLevels - 1);
  // The detail comes late: the first passes know hardly more than the colours, so most of the way
  // is spent in the coarse levels, the fine ones only near the end.
  float detail = coarsest * (1.0 - pow(reached, ${glsl(DETAIL_LATE)}));
  // The first colours known come in over the ink as a wave too, from the same side or corner.
  float imaged = smoothstep(0.0, 1.0,
    clamp(uImaged * (1.0 + ${glsl(DETAIL_LAG)}) - along * ${glsl(DETAIL_LAG)}, 0.0, 1.0));
  vec4 colour = mix(uInk, vec4(colourAt(centre, detail), 1.0), imaged);

  // A wave walks the same way, swelling and shrinking the dots; a slower one crosses it, so it
  // never repeats plainly. The dots grow fuller as the detail comes.
  vec2 across = vec2(-uTravel.y, uTravel.x);
  float walk = 0.75 * sin(dot(centre, uTravel) / (cell * 9.0) - uTime * 2.2)
             + 0.25 * sin(dot(centre, across * 0.6 + uTravel * 0.8) / (cell * 19.0) - uTime * 1.1);
  float radius = cell * (mix(0.2, 0.3, reached) + 0.18 * walk * uMotion);
  // To form the picture the dots swell until they merge, past the cell's corners, each taking
  // the sharp picture inside it as it grows, so the merged dots are the picture.
  // While it loads, a tap's wave swells the dots it passes: something to play with while waiting.
  // It dies away as the picture forms.
  float swell = max(swellAt(centre), heldAt(centre)) * (1.0 - melt);
  radius = min(radius + cell * ${glsl(RIPPLE_SWELL)} * swell, cell * 0.56);
  radius = mix(radius, cell * ${glsl(MERGED)}, melt);
  float inside = clamp(0.5 - (length(p - centre) - radius) / max(uDensity, 1.0), 0.0, 1.0);
  vec3 picture = focused(p, cell * 1.5 * (1.0 - melt));
  vec3 rgb = mix(colour.rgb, picture, melt);
  float alpha = inside * colour.a * shown;
  rgb *= alpha;
  gl_FragColor = vec4(rgb, alpha);
}`;

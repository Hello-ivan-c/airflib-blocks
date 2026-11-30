/**
 * liquidShader: the GLSL program that draws the glass (lib/liquid-gpu runs it). Per pixel it
 * measures the distance to every pane, joins them with a smooth minimum (the necks), and from that
 * one field works out the antialiased edge, the lens (a quarter-circle bevel, flat on a neck's crest),
 * the bent and split copy of the medium under bending panes, the tint, the rim light and the outline.
 * Recessed (frosted glass), the light turns over: shade inside the edge it comes from, light on
 * the far one, as in a dip pressed into the page.
 * Docs: https://airflib.com/docs/lib#liquid-shader
 */

/** The most panes one sheet draws; more are left out. */
export const MAX_PANES = 8;

export const FRAGMENT = `
precision highp float;
#define MAX_PANES ${String(MAX_PANES)}
varying vec2 vUv;
uniform vec2 uSheet;
uniform float uDensity;
uniform int uCount;
uniform vec4 uRect[MAX_PANES];
uniform vec4 uShape[MAX_PANES];
uniform vec2 uDir[MAX_PANES];
uniform float uMerge;
uniform float uDepth;
uniform float uRefraction;
uniform float uDispersion;
uniform float uSaturation;
uniform vec4 uTint;
uniform float uRim;
uniform float uRecess;
uniform vec4 uOutline;
uniform bool uHasMedium;
uniform sampler2D uMedium;
uniform vec2 uGlassOrigin;
uniform float uZoom;
uniform vec2 uFitOrigin;
uniform vec2 uFitScale;
uniform vec2 uMediumSize;

const float SQUEEZE = 0.5;
const float PRESS_FLATTEN = 0.55;
const float MIN_DEPTH = 1.5;
/** The outline's width, in CSS px: a hairline that keeps the glass apart from a page of its own colour. */
const float OUTLINE_WIDTH = 1.0;
/** A dip's crisp band and the soft one past it, in CSS px, and how strong its shade and light are. */
const float DIP_CRISP = 2.2;
const float DIP_SOFT = 8.0;
const vec2 DIP_SHADE = vec2(0.3, 0.12);
const vec2 DIP_LIGHT = vec2(0.85, 0.22);
/** A dip's light and shade at their fullest: a rim this strong, past it a dip stops looking real. */
const float DIP_MOST = 0.28;
/** A dark veil greys what frost lets through, so in a dip it keeps only this share of itself. */
const float DIP_DARK_VEIL = 0.4;

// Panes come in as values: WebGL 1 indexes uniform arrays only with a loop's own counter.
float paneDistance(vec2 p, vec4 rect, vec4 shape, vec2 dir) {
  vec2 halfSize = rect.zw * 0.5;
  float radius = min(shape.x, min(halfSize.x, halfSize.y));
  vec2 d = p - (rect.xy + halfSize);
  float shrink = 1.0;
  if (shape.z != 0.0) {
    float along = 1.0 + shape.z;
    float across = 1.0 - SQUEEZE * shape.z;
    float onAxis = dot(d, dir) / along;
    float offAxis = (-d.x * dir.y + d.y * dir.x) / across;
    d = onAxis * dir + offAxis * vec2(-dir.y, dir.x);
    shrink = min(along, across);
  }
  vec2 q = abs(d) - (halfSize - radius);
  return (length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - radius) * shrink;
}

float sheetDistance(vec2 p) {
  float blend = uMerge * 2.0;
  float field = 1e5;
  for (int i = 0; i < MAX_PANES; i++) {
    if (i >= uCount) break;
    float next = paneDistance(p, uRect[i], uShape[i], uDir[i]);
    if (i == 0 || blend < 0.001) {
      field = min(field, next);
    } else {
      float h = max(blend - abs(field - next), 0.0) / blend;
      field = min(field, next) - h * h * blend * 0.25;
    }
  }
  return field;
}

/** The pane nearest a point: the depth flattened by its press, whether it bends the medium, and how far it stretches. */
vec3 nearest(vec2 p) {
  float best = 1e5;
  vec3 result = vec3(MIN_DEPTH, 0.0, 0.0);
  for (int i = 0; i < MAX_PANES; i++) {
    if (i >= uCount) break;
    float d = paneDistance(p, uRect[i], uShape[i], uDir[i]);
    if (d < best) {
      best = d;
      float paneDepth = max(MIN_DEPTH, uDepth * (1.0 - PRESS_FLATTEN * uShape[i].y));
      result = vec3(paneDepth, uShape[i].w, uShape[i].z);
    }
  }
  return result;
}

vec2 mediumUv(vec2 css) {
  vec2 page = uGlassOrigin + css * uZoom;
  return (page - uFitOrigin) / uFitScale / uMediumSize;
}

// The medium arrives already frosted (lib/liquid-frost), so one sample is all a pixel needs.
vec3 frosted(vec2 css) {
  return texture2D(uMedium, mediumUv(css)).rgb;
}

void main() {
  vec2 css = vUv * uSheet;
  float edge = sheetDistance(css);
  float cover = clamp(0.5 - edge * uDensity, 0.0, 1.0);
  if (cover <= 0.0) discard;
  vec3 pane = nearest(css);
  float depth = pane.x;
  float inside = -edge;
  float glow = max(depth * 0.45, 1.1);

  // The slope over a wide window: in a thin neck the two sides cancel, so its crest stays flat.
  float reach = max(1.0 / uDensity, depth * 0.25);
  vec2 slope = vec2(
    sheetDistance(css + vec2(reach, 0.0)) - sheetDistance(css - vec2(reach, 0.0)),
    sheetDistance(css + vec2(0.0, reach)) - sheetDistance(css - vec2(0.0, reach))
  );
  float slopeLength = length(slope);
  vec2 normal = slopeLength > 0.0 ? slope / slopeLength : vec2(0.0);
  float steepness = min(slopeLength / (2.0 * reach), 1.0);
  float t = 1.0 - clamp(max(inside, 0.0) / depth, 0.0, 1.0);
  float bend = (1.0 - sqrt(1.0 - t * t)) * steepness;

  // Premultiplied colour, built from the bottom up: the bent copy, the tint, the rim.
  vec4 color = vec4(0.0);
  if (uHasMedium && pane.y > 0.5) {
    vec2 offset = normal * bend * uRefraction;
    vec3 bent = vec3(
      frosted(css + offset * (1.0 + uDispersion)).r,
      frosted(css + offset).g,
      frosted(css + offset * (1.0 - uDispersion)).b
    );
    float luma = dot(bent, vec3(0.2126, 0.7152, 0.0722));
    color = vec4(clamp(mix(vec3(luma), bent, uSaturation), 0.0, 1.0), 1.0);
  }
  float darkness = 1.0 - dot(uTint.rgb, vec3(0.2126, 0.7152, 0.0722));
  float veil = uTint.a * (1.0 - uRecess * darkness * (1.0 - DIP_DARK_VEIL));
  color = vec4(uTint.rgb * veil, veil) + color * (1.0 - veil);
  float facing = dot(normal, normalize(vec2(-0.6, -0.8)));
  float rimLine = exp(-max(inside, 0.0) / 1.1);
  float rimGlow = exp(-max(inside, 0.0) / glow);
  float rim = rimLine * (facing > 0.0 ? 0.85 * facing : 0.35 * -facing) + rimGlow * 0.16 * abs(facing);
  float light = clamp(rim, 0.0, 1.0) * uRim * (1.0 - uRecess);
  color = vec4(vec3(light), light) + color * (1.0 - light);
  if (uRecess > 0.0) {
    vec2 band = vec2(exp(-max(inside, 0.0) / DIP_CRISP), exp(-max(inside, 0.0) / min(DIP_SOFT, max(depth, DIP_CRISP))));
    float dip = uRecess * uRim * DIP_MOST;
    float shade = clamp(dot(band, DIP_SHADE) * max(facing, 0.0) * dip, 0.0, 1.0);
    color = vec4(vec3(0.0), shade) + color * (1.0 - shade);
    float lit = clamp(dot(band, DIP_LIGHT) * max(-facing, 0.0) * dip, 0.0, 1.0);
    color = vec4(vec3(lit), lit) + color * (1.0 - lit);
  }
  // Over the rim, so the edge reads even where the light is brightest.
  float outline = (1.0 - smoothstep(0.0, OUTLINE_WIDTH, max(inside, 0.0))) * uOutline.a * (1.0 - uRecess * 0.6);
  color = vec4(uOutline.rgb * outline, outline) + color * (1.0 - outline);
  gl_FragColor = color * cover;
}`;

/**
 * One pass of a Gaussian blur along `uStep`: 15 taps `uStep` apart, weighted for a sigma of `uSigma`
 * taps. Run across, then down, it frosts the medium as Chromium's feGaussianBlur does.
 */
export const BLUR = `
precision highp float;
varying vec2 vUv;
uniform sampler2D uImage;
uniform vec2 uStep;
uniform float uSigma;
void main() {
  vec4 sum = vec4(0.0);
  float total = 0.0;
  for (int i = -7; i <= 7; i++) {
    float x = float(i);
    float weight = exp(-x * x / (2.0 * uSigma * uSigma));
    sum += texture2D(uImage, vUv + uStep * x) * weight;
    total += weight;
  }
  gl_FragColor = sum / total;
}`;

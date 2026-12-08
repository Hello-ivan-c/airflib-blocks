/**
 * rippleShader: the GLSL that carries one picture into another the way a charge discharges
 * (lib/ripple-gl runs it). First the picture is drawn straight in towards a point, as by gravity:
 * no turning, only a pull that is strongest near the point and fades with distance; what it draws
 * in is smeared out behind itself along the pull's lines, as if caught in a field, and the air
 * round the point shimmers as the charge grows. Then a front goes out from the point (or comes in
 * to it, from beyond the edges): a swell that pushes what lies under it the way it travels, like
 * a lens, with a faint split of colour at its crest. Behind it the air shimmers: a fine, fast,
 * turbulent refraction, as where warm air meets cold, that dies away with distance and time.
 * Ahead of the front is the old picture, behind it (where it has been) the new one, and both are
 * softened where the front passes. Every length is in canvas px.
 * Docs: https://airflib.com/docs/lib#ripple-shader
 */

export const RIPPLE_FRAGMENT = `
precision highp float;
varying vec2 vUv;
uniform sampler2D uOld;
uniform sampler2D uNew;
uniform vec2 uSize;
uniform vec2 uOrigin;
// The pull now: how far a point is drawn in at the strongest, where it is strongest (uCore from
// the point, so the point itself stays put) and how far out it reaches before fading.
uniform float uGravity;
uniform float uCore;
uniform float uReach;
// Where the front is, as a distance from the point; it counts only once it is let go (1).
uniform float uFront;
uniform float uLaunched;
// Which way it travels: 1 out from the point, -1 in to it.
uniform float uDirection;
// The front's swell now: how far it pushes the picture, and how broad it is.
uniform float uLens;
uniform float uBreadth;
// How far the swell's crest splits the colours apart, as a share of its push.
uniform float uSplit;
// The shimmer behind the front now: how far it bends the picture, how far behind the front it
// fades, how fine its grain is, and the clock that stirs it, in seconds.
uniform float uHaze;
uniform float uHazeTail;
uniform float uGrain;
uniform float uTime;
// The same shimmer round the point while it gathers, growing with the charge: energy building.
uniform float uSimmer;
// The softening at the front, now.
uniform float uBlur;
// How far the pull smears the view out along its lines, at the strongest, in px: what is drawn
// in leaves a trail behind it, as if caught in a field rather than only bent.
uniform float uDrag;

const int TAPS = 12;
const int DRAG_TAPS = 10;
const float GOLDEN = 2.3999632;

// A hash without sin, so it stays even on phones' graphics cards.
float hash(vec2 cell) {
  vec3 p = fract(vec3(cell.xyx) * 0.1031);
  p += dot(p, p.yzx + 33.33);
  return fract((p.x + p.y) * p.z);
}

// A soft disc of TAPS samples, golden-angle spaced: a blur of any radius in one pass.
vec4 soft(sampler2D picture, vec2 point, float radius) {
  if (radius < 0.5) return texture2D(picture, point / uSize);
  // Turned its own way at each pixel, so a wide blur reads as a haze and not as copies.
  float turn = hash(point) * 6.2831853;
  vec4 sum = vec4(0.0);
  for (int i = 0; i < TAPS; i++) {
    float share = (float(i) + 0.5) / float(TAPS);
    float angle = float(i) * GOLDEN + turn;
    vec2 nudge = vec2(cos(angle), sin(angle)) * radius * sqrt(share);
    sum += texture2D(picture, (point + nudge) / uSize);
  }
  return sum / float(TAPS);
}

// Both pictures at once, washed that far from the old to the new.
vec4 both(vec2 point, float radius, float washed) {
  return mix(soft(uOld, point, radius), soft(uNew, point, radius), washed);
}

// The view smeared outward from the point over span px, as if streaming in along the pull's
// lines; a little spread across them too, so the trail is a haze and not a set of copies.
vec4 dragged(vec2 point, vec2 outward, float span, float radius, float washed) {
  vec2 across = vec2(-outward.y, outward.x);
  // Each pixel starts its taps at its own offset, so neighbours fill each other's gaps.
  float jitter = hash(point);
  vec4 sum = vec4(0.0);
  for (int i = 0; i < DRAG_TAPS; i++) {
    float share = (float(i) + jitter) / float(DRAG_TAPS);
    float angle = float(i) * GOLDEN + jitter * 6.2831853;
    // Softened where the front passes too: a disc of that radius round each step of the trail.
    vec2 disc = vec2(cos(angle), sin(angle)) * radius * sqrt(share);
    vec2 at = point + outward * span * share + across * span * 0.25 * sin(angle) + disc;
    sum += mix(texture2D(uOld, at / uSize), texture2D(uNew, at / uSize), washed);
  }
  return sum / float(DRAG_TAPS);
}

// The view at a point as it is drawn now: smeared along the pull, or only softened.
vec4 look(vec2 point, vec2 outward, float trail, float radius, float washed) {
  return trail > 0.75 ? dragged(point, outward, trail, radius, washed) : both(point, radius, washed);
}

// Smooth value noise, 0-1.
float noise(vec2 at) {
  vec2 cell = floor(at);
  vec2 inside = fract(at);
  vec2 ease = inside * inside * (3.0 - 2.0 * inside);
  float a = hash(cell);
  float b = hash(cell + vec2(1.0, 0.0));
  float c = hash(cell + vec2(0.0, 1.0));
  float d = hash(cell + vec2(1.0, 1.0));
  return mix(mix(a, b, ease.x), mix(c, d, ease.x), ease.y) - 0.5;
}

// Two layers of air drifting past each other at different speeds and grains: where they cross
// the bend boils instead of sliding, which is what reads as heat rather than water.
vec2 shimmer(vec2 point) {
  vec2 at = point / uGrain;
  float t = uTime;
  vec2 warm = vec2(noise(at + vec2(0.0, t * 7.0)), noise(at + vec2(17.3, t * 6.1)));
  vec2 cold = vec2(
    noise(at * 2.3 + vec2(t * 5.3, 41.7)),
    noise(at * 2.3 + vec2(t * -4.7, 9.1))
  );
  return warm * 1.4 + cold * 0.8;
}

void main() {
  vec2 point = vUv * uSize;
  vec2 away = point - uOrigin;
  float far = length(away);
  vec2 outward = far > 0.001 ? away / far : vec2(0.0);
  // Signed distance to the front: above zero the point is still ahead of it, not yet reached.
  float ahead = (far - uFront) * uDirection;

  // The pull: each point shows what lies a little further out, so the picture seems drawn in.
  // Zero at the point itself (nothing to tear), strongest at uCore, fading over uReach.
  float well = (1.0 - exp(-far / uCore)) * exp(-far / uReach);
  vec2 source = point + outward * uGravity * well;

  // The swell: pushes what lies under it the way it travels, sharper ahead than behind.
  float across = ahead / (uBreadth * (ahead > 0.0 ? 0.8 : 1.6));
  float lift = exp(-across * across);
  vec2 push = outward * uDirection * uLens * lift;
  source -= push;

  // The shimmer: only behind the front, rising from nothing just behind the crest.
  float behind = max(-ahead, 0.0);
  float haze = uHaze * smoothstep(0.0, uBreadth, behind) * exp(-behind / uHazeTail);
  haze += uSimmer * exp(-far / (uCore * 2.5));
  if (haze > 0.02) source += shimmer(point) * haze;

  // Softened where the front passes, more behind it than ahead.
  float spread = ahead / (uBreadth * (ahead > 0.0 ? 1.5 : 4.0));
  float radius = uBlur * exp(-spread * spread);
  float washed = (1.0 - smoothstep(-uBreadth * 1.2, uBreadth * 0.4, ahead)) * uLaunched;
  // Only what is being drawn in trails: the new view arrives whole.
  float trail = uDrag * well * (1.0 - washed);
  vec4 colour = look(source, outward, trail, radius, washed);

  // The crest splits the colours a little, red ahead and blue behind, each drawn as softly as
  // the rest, so the fringe is a tint and not a sharp copy over a blur.
  vec2 split = push * uSplit;
  if (dot(split, split) > 0.0625) {
    colour.r = look(source + split, outward, trail, radius, washed).r;
    colour.b = look(source - split, outward, trail, radius, washed).b;
  }
  gl_FragColor = colour;
}`;

/**
 * liquidShader: the GLSL program that draws the glass (lib/liquid-gpu runs it). Per pixel it
 * measures the distance to every pane, joins them with a smooth minimum (the necks), and from that
 * one field works out the antialiased edge, the lens (a quarter-circle bevel, flat on a neck's crest),
 * the bent and split copy of the medium under bending panes, the tint, the rim light and the outline.
 * Recessed (frosted glass), the light turns over: shade inside the edge it comes from, light on
 * the far one, as in a dip pressed into the page. A pane filled with a picture (lib/liquid-images)
 * shows it, bent at the edge as the glass bends; where panes flow together their pictures blend,
 * each weighed by how near its pane is.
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
uniform bool uHasImages;
uniform sampler2D uImages;
uniform vec4 uImageCell[MAX_PANES];
uniform float uImageAspect[MAX_PANES];
uniform float uSolid;
uniform float uBlend;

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
/** A picture bends this share of what the glass bends the page: enough to read as glass, never a fisheye. */
const float PICTURE_BEND = 0.3;
/** Pictures blend over this share of the distance at which panes start to flow together. */
const float BLEND_SPREAD = 1.0;
/**
 * How far two pictures have gone into each other decides how far they flow: the tongues' reach and
 * the drag both grow with it, from nothing at the first touch to full once the overlap is this share
 * of the smaller picture's narrower side: slowly at first, then the faster the deeper.
 */
const float FULL_BLEND_AT = 0.8;
/** How far inside its atlas cell a picture is read, as a share of the cell: past linear filtering's reach. */
const float CELL_INSET = 0.003;
/**
 * Where pictures meet, they flow as two dense liquids, never a cross-fade: every point shows one
 * picture whole, and the border between them runs in tongues that reach this share of the blend's
 * px into either side, curled like stirred paint over lobes this many px across.
 */
const float TONGUE_OF_BLEND = 1.1;
const float TONGUE_PX = 70.0;
/**
 * Near the border both pictures are dragged by one current, up to this share of the blend's px,
 * fading over this share of it away from the border: the two read as one liquid pulled along.
 */
const float DRAG_OF_BLEND = 0.5;
const float DRAG_REACH_OF_BLEND = 0.7;
/** The border is eased over this much of the gap between the two panes' distances (about this many px across on screen): a soft seam, never a line. */
const float BORDER_PX = 20.0;
/**
 * Pressed together, two pictures squeeze like jelly rather than slide under each other: the part one
 * has gone into is not cut off but pressed into a band this many px deep along the border, from the
 * first touch on and the harder the deeper. At most this share of the band, so no pixel ever folds back.
 */
const float PRESS_BAND_PX = 60.0;
const float PRESS_MOST = 0.85;
const float PRESS_OF_HIDDEN = 0.7;
/**
 * At the border each picture is smeared towards the other like a brush stroke, never blurred all
 * round: its detail is drawn out up to this many px, over this many px from the border, from taps
 * that fade along the stroke. So the seam stays soft and nothing of one picture shows through the other.
 */
const float SMEAR_PX = 22.0;
const float SMEAR_REACH_PX = 14.0;
const int SMEAR_TAPS = 6;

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

/**
 * A picture's place for a point of its pane: cropped to cover the pane, as object-fit: cover does.
 * Past the pane (in a neck) the picture carries on mirrored, so it never smears its last row.
 */
vec2 coverUv(vec2 p, vec4 rect, float aspect) {
  float box = rect.z / rect.w;
  vec2 scale = box > aspect ? vec2(1.0, aspect / box) : vec2(box / aspect, 1.0);
  vec2 uv = 0.5 + ((p - rect.xy) / rect.zw - 0.5) * scale;
  // Mirrored past its edge, and kept a hair inside its cell, so a neighbour in the atlas never bleeds in as a coloured line.
  return clamp(1.0 - abs(1.0 - mod(uv, 2.0)), CELL_INSET, 1.0 - CELL_INSET);
}

vec3 pictureAt(vec2 p, vec4 rect, vec4 cell, float aspect) {
  return texture2D(uImages, cell.xy + coverUv(p, rect, aspect) * cell.zw).rgb;
}

float hash(vec2 cell) {
  return fract(sin(dot(cell, vec2(127.1, 311.7))) * 43758.5453);
}

/** Smooth noise, 0–1, in two octaves: soft swirls with a little grain in them. */
float swirl(vec2 p) {
  float sum = 0.0;
  float scale = 1.0;
  float share = 0.65;
  for (int octave = 0; octave < 2; octave++) {
    vec2 cell = floor(p * scale);
    vec2 f = fract(p * scale);
    vec2 u = f * f * (3.0 - 2.0 * f);
    float n = mix(
      mix(hash(cell), hash(cell + vec2(1.0, 0.0)), u.x),
      mix(hash(cell + vec2(0.0, 1.0)), hash(cell + vec2(1.0, 1.0)), u.x),
      u.y
    );
    sum += n * share;
    scale *= 2.0;
    share = 0.35;
  }
  return sum;
}

/**
 * How far apart two panes are, in px, as they are drawn: below 0, how deep they overlap. A pane is its
 * inner box grown by its corner radius, so the gap is the boxes' gap less both radii. A stretched
 * pane counts by the box around its stretch and its narrower radius: never touching before it does.
 */
float paneGap(vec4 rectA, vec4 shapeA, vec2 dirA, vec4 rectB, vec4 shapeB, vec2 dirB) {
  vec2 halfA = rectA.zw * 0.5;
  vec2 halfB = rectB.zw * 0.5;
  float radiusA = min(shapeA.x, min(halfA.x, halfA.y));
  float radiusB = min(shapeB.x, min(halfB.x, halfB.y));
  vec2 innerA = halfA - radiusA;
  vec2 innerB = halfB - radiusB;
  if (shapeA.z != 0.0) {
    vec2 stretch = vec2(1.0 + shapeA.z, 1.0 - SQUEEZE * shapeA.z);
    mat2 turn = mat2(abs(dirA.x), abs(dirA.y), abs(dirA.y), abs(dirA.x));
    innerA = turn * (stretch * (turn * innerA));
    radiusA *= min(stretch.x, stretch.y);
  }
  if (shapeB.z != 0.0) {
    vec2 stretch = vec2(1.0 + shapeB.z, 1.0 - SQUEEZE * shapeB.z);
    mat2 turn = mat2(abs(dirB.x), abs(dirB.y), abs(dirB.y), abs(dirB.x));
    innerB = turn * (stretch * (turn * innerB));
    radiusB *= min(stretch.x, stretch.y);
  }
  vec2 apart = abs((rectA.xy + halfA) - (rectB.xy + halfB)) - (innerA + innerB);
  float boxes = max(apart.x, apart.y) > 0.0 ? length(max(apart, 0.0)) : max(apart.x, apart.y);
  return boxes - radiusA - radiusB;
}

/** A picture at a point, split as the glass splits colour. */
vec3 pictureSplit(vec2 at, vec2 offset, vec4 rect, vec4 cell, float aspect) {
  return vec3(
    pictureAt(at + offset * uDispersion, rect, cell, aspect).r,
    pictureAt(at, rect, cell, aspect).g,
    pictureAt(at - offset * uDispersion, rect, cell, aspect).b
  );
}

/** Smooth noise curled by itself, 0–1: lobes that fold like stirred paint rather than round blobs. */
float curled(vec2 q) {
  vec2 fold = vec2(swirl(q * 0.7 + 1.3), swirl(q * 0.7 + 4.1)) - 0.5;
  return swirl(q + fold * 3.0);
}

/** The current near the border of a pair, in px: one direction for both pictures, so they move as one. */
/** A picture drawn out from a point along dir, reach px long, in linear light: a stroke's tail, heaviest at its head. */
vec3 smeared(vec2 at, vec2 offset, vec2 dir, float reach, vec4 rect, vec4 cell, float aspect) {
  vec3 head = pictureSplit(at, offset, rect, cell, aspect);
  if (reach < 0.5) return head * head;
  vec3 sum = head * head;
  float total = 1.0;
  for (int k = 1; k <= SMEAR_TAPS; k++) {
    float along = float(k) / float(SMEAR_TAPS);
    vec3 tap = pictureAt(at + dir * reach * along, rect, cell, aspect);
    float weight = 1.0 - along * 0.6;
    sum += tap * tap * weight;
    total += weight;
  }
  return sum / total;
}

vec2 current(vec2 q) {
  return (vec2(swirl(q + 8.2), swirl(q + 2.9)) - 0.5) * 2.0;
}

/**
 * The pictures at a point, bent by the offset: the colour there, and how much of the point the
 * pictures own (the rest is the panes with none). The picture of the deepest pane leads; each other
 * one joins it only once their two panes overlap, flowing in further as they go deeper, so a pane
 * apart keeps its picture whole however the others meet. Every point shows one picture, never a mix:
 * the border runs in liquid tongues, and near it both pictures are dragged by one current.
 */
vec4 pictures(vec2 p, vec2 offset) {
  // How far the point is outside every pane (0 on one), and the deepest pane at it.
  float nearest = 1e5;
  float closest = 1e5;
  int lead = 0;
  vec4 leadRect = vec4(0.0);
  vec4 leadShape = vec4(0.0);
  vec2 leadDir = vec2(1.0, 0.0);
  vec4 leadCell = vec4(0.0);
  float leadAspect = 1.0;
  for (int i = 0; i < MAX_PANES; i++) {
    if (i >= uCount) break;
    float d = paneDistance(p, uRect[i], uShape[i], uDir[i]);
    nearest = min(nearest, max(d, 0.0));
    if (d < closest) {
      closest = d;
      lead = i;
      leadRect = uRect[i];
      leadShape = uShape[i];
      leadDir = uDir[i];
      leadCell = uImageCell[i];
      leadAspect = uImageAspect[i];
    }
  }
  float flow = max(uMerge * BLEND_SPREAD, 1.0);
  // Apart, each picture keeps its own pane; only the neck between panes is shared.
  float apart = max(flow * smoothstep(0.0, flow, nearest), 1.0);
  float total = 1.0;
  float owned = leadCell.z > 0.0 ? 1.0 : 0.0;
  vec2 leadDrag = vec2(0.0);
  float leadDragStrength = 0.0;
  vec2 leadPress = vec2(0.0);
  float leadPressStrength = 0.0;
  vec2 leadTowards = vec2(1.0, 0.0);
  float leadSmear = 0.0;
  vec3 colours = vec3(0.0);
  float taken = 0.0;
  for (int i = 0; i < MAX_PANES; i++) {
    if (i >= uCount) break;
    if (i == lead) continue;
    vec2 sizes = min(leadRect.zw, uRect[i].zw);
    float inside = -paneGap(leadRect, leadShape, leadDir, uRect[i], uShape[i], uDir[i]) / min(sizes.x, sizes.y);
    float into = clamp(inside / FULL_BLEND_AT, 0.0, 1.0);
    // Gentle at the first touch, steady through the middle, settled when deep: never a late jolt.
    float touching = into * into * (3.0 - 2.0 * into);
    float away = paneDistance(p, uRect[i], uShape[i], uDir[i]) - closest;
    float weight = exp(-away / apart);
    total += weight;
    if (weight <= 0.001 && inside <= 0.0) continue;
    // The tongues and the current ride on the pair's middle, so the border is one line from either side.
    vec2 q = (p - (leadRect.xy + uRect[i].xy) * 0.5) / TONGUE_PX + float(lead + i) * 5.3;
    float tongue = (curled(q) - 0.5) * 2.0 * uBlend * TONGUE_OF_BLEND * touching;
    float border = away + (i > lead ? tongue : -tongue);
    // Overlapping, the border alone decides; apart, the neck splits where it always did. Never both at once.
    float share = inside > 0.0 ? smoothstep(BORDER_PX, -BORDER_PX, border) : weight;
    // How deep each picture is pressed, in px: most of its half of the overlap, from the first touch,
    // never all of it, so the press never reaches the picture's own edge and shows its mirrored fold.
    float pressed = min(max(inside, 0.0) * min(sizes.x, sizes.y) * 0.5 * PRESS_OF_HIDDEN, PRESS_BAND_PX * PRESS_MOST);
    vec2 towards = (uRect[i].xy + uRect[i].zw * 0.5) - (leadRect.xy + leadRect.zw * 0.5);
    towards = length(towards) > 0.0 ? normalize(towards) : vec2(1.0, 0.0);
    float leadSide = exp(-max(border, 0.0) * 0.5 / PRESS_BAND_PX);
    float otherSide = exp(-max(-border, 0.0) * 0.5 / PRESS_BAND_PX);
    vec2 press = -towards * pressed * otherSide;
    if (leadSide * pressed > leadPressStrength) {
      leadPressStrength = leadSide * pressed;
      leadPress = towards * pressed * leadSide;
    }
    // Each picture's stroke runs from inside it out to the border: the lead's from beyond, the other's from its own side.
    float smearLead = SMEAR_PX * exp(-max(border, 0.0) * 0.5 / SMEAR_REACH_PX) * touching;
    if (smearLead > leadSmear) {
      leadSmear = smearLead;
      leadTowards = towards;
    }
    float smearOther = SMEAR_PX * exp(-max(-border, 0.0) * 0.5 / SMEAR_REACH_PX) * touching;
    float strength = exp(-abs(border) / max(uBlend * DRAG_REACH_OF_BLEND, 1.0)) * touching;
    vec2 drag = current(q) * uBlend * DRAG_OF_BLEND * strength;
    if (strength > leadDragStrength) {
      leadDragStrength = strength;
      leadDrag = drag;
    }
    if (uImageCell[i].z <= 0.0) continue;
    // A pane with a picture owns its weight even where the border gives the point to the other: else the medium shows through.
    owned += weight;
    if (share <= 0.001) continue;
    colours += smeared(p + offset + drag + press, offset, towards, smearOther, uRect[i], uImageCell[i], uImageAspect[i]) * share;
    taken += share;
  }
  if (owned <= 0.0) return vec4(0.0);
  if (leadCell.z > 0.0) {
    // The lead fills what the others have not taken: where one takes a point whole, it gives it whole.
    float rest = max(1.0 - taken, 0.0);
    colours += smeared(p + offset + leadDrag + leadPress, offset, -leadTowards, leadSmear, leadRect, leadCell, leadAspect) * rest;
    taken += rest;
  }
  vec3 mixed = colours / max(taken, 1e-3);
  return vec4(sqrt(max(mixed, 0.0)), owned / total);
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
  // Solid is filled by the page under the canvas: only its pictures are drawn here.
  color *= 1.0 - uSolid;
  if (uHasImages) {
    // A picture bends inward at the edge, as under a lens, so it shows only itself.
    vec4 picture = pictures(css, -normal * bend * uRefraction * PICTURE_BEND);
    color = vec4(picture.rgb, 1.0) * picture.a + color * (1.0 - picture.a);
  }
  float facing = dot(normal, normalize(vec2(-0.6, -0.8)));
  float rimLine = exp(-max(inside, 0.0) / 1.1);
  float rimGlow = exp(-max(inside, 0.0) / glow);
  float rim = rimLine * (facing > 0.0 ? 0.85 * facing : 0.35 * -facing) + rimGlow * 0.16 * abs(facing);
  float light = clamp(rim, 0.0, 1.0) * uRim * (1.0 - uRecess) * (1.0 - uSolid);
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
  float outline = (1.0 - smoothstep(0.0, OUTLINE_WIDTH, max(inside, 0.0))) * uOutline.a * (1.0 - uRecess * 0.6) * (1.0 - uSolid);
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

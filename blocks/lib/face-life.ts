/**
 * faceLife: the small steady signs of life on a face, over whatever it is doing. The body
 * breathes, hops, sways and shakes, stretching and squashing as it does, and carries the face;
 * its look jumps from place to place and rests, the eyes further than the mouth, as a turning
 * head's do; the eyes blink, and blink as the expression changes.
 * And it talks, in any expression: the lips take the shapes of speech, wide, round, open, shut,
 * one after another. None of it resizes the features: what a face does with them is a gesture
 * (lib/face-gestures). Each pose says how much of each it wants (lib/face-pose, "Life").
 * Docs: https://airflib.com/docs/lib#face-life
 */

import type { FacePose } from "./face-pose";

export interface FaceMoment {
  /** Seconds since the face appeared. */
  time: number;
  /** How much it talks, 0–1: eased in and out by the caller, so speech starts and stops softly. */
  speaking: number;
  /** Seconds since the expression last changed: a face blinks as it changes its mind. */
  sinceChange: number;
  /** With reduced motion nothing moves: a talking face holds its mouth open instead. */
  still: boolean;
}

/** A shape the lips take in speech. */
interface Viseme {
  /** The mouth's width, as a share of the expression's own. */
  wide: number;
  /** How far the lower lip drops and the upper one rises. */
  open: number;
  top: number;
  /** How much of the expression's own opening it shuts. */
  shut: number;
  /** How far the tongue rises for the sound. */
  lift: number;
}

const TURN = Math.PI * 2;

/** Turns a second, for each kind of motion. Slow ones never share a rhythm, so nothing loops in step. */
const BREATH_HZ = 0.24;
const BOUNCE_HZ = 0.9;
const NOD_HZ = { main: 0.11, second: 0.29 };
const TREMBLE_HZ = { main: 9, second: 13.7 };
const QUIVER_HZ = 3.1;
/** The second wave of a pair counts for this much of the first. */
const SECOND_WAVE = 0.5;

/**
 * A look does not glide: it goes somewhere quickly and stays there. Every few seconds it picks a
 * new place, or comes back to you, and gets there in a fraction of a second.
 */
const LOOK_HOLD_S = 2.6;
const LOOK_MOVE_S = 0.16;
/** How often the look is straight at the viewer rather than off somewhere. */
const LOOK_AT_YOU = 0.45;
/** Numbers that scatter a count into a share 0–1 that looks random and is the same every time. */
const SCATTER = { step: 12.9898, spread: 43758.5453 };
/** How far apart the counts are that decide whether a look is at you, and how high it is. */
const LOOK_SEED = 78.233;
/** A look drifts less up and down than sideways, and the mouth follows the eyes only this far. */
const WANDER_Y_SHARE = 0.5;
const MOUTH_FOLLOWS = 0.45;
/** Eyes turned aside draw together, as on a turning head: units of gap a unit of look. */
const TURN_NARROWS = 0.35;
/** A swaying body also sinks a little, in units a degree. */
const NOD_SINK = 0.2;
/** A hop lifts the body this many units for each unit of bounce, and stretches it by this share. */
const HOP_HEIGHT = 2.2;
const HOP_STRETCH = 0.035;
/**
 * How high a hop is half-way, 0–1: a squared wave spends as long above a half as below it. Above
 * it the body is stretched, below it squashed.
 */
const HOP_MIDDLE = 0.5;
/** A breath swells the body's height by this share for each unit of breath, and narrows it as much. */
const BREATH_SWELLS = 0.022;

/**
 * Laughter: "ha"s a second, coming in bursts with a breath between them. On each one the mouth
 * shuts by this share, the body drops by this much, in units, and squashes by this share, then
 * all spring back.
 */
const LAUGH = {
  hz: 4.6,
  burstHz: 0.42,
  shuts: 0.42,
  drops: 1.3,
  squints: 0.5,
  squashes: 0.03,
};

/** The fog's beat: beats a second, when in each the two swells come, how long each lasts (as
 *  shares of a beat), and how much softer the second is. */
const BEAT = { hz: 1.1, first: 0.12, second: 0.36, lasts: 0.12, softer: 0.7 };

/**
 * A stuck-out tongue is a muscle, held: it gives only a little to its own weight as the head leans
 * (this far for each degree), and barely stirs by itself.
 */
const TONGUE_HANGS = -0.012;
const TONGUE_SWAY = { hz: 0.5, far: 0.04 };

/** Tears a second. */
const TEAR_HZ = 0.55;

/** Blinks: one every few seconds, and a second, rarer one that makes some of them double. */
const BLINK_EVERY_S = 3.7;
const SECOND_BLINK_EVERY_S = 9.1;
const BLINK_S = 0.22;
/** A shut eye is this much wider than an open one, and its line sags this far in the middle. */
const BLINK_WIDENS = 0.2;
const BLINK_SAGS = 0.8;

/** Speech: lip shapes a second. Each is held and flows into the next. */
const VISEME_HZ = 4.2;
const VISEMES: readonly Viseme[] = [
  // "ah": open
  { wide: 1, open: 6.5, top: 1.2, shut: 0.3, lift: 0 },
  // "ee": wide and nearly shut
  { wide: 1.2, open: 2.6, top: 0.4, shut: 0.6, lift: 1.4 },
  // "oo": small and round
  { wide: 0.72, open: 4, top: 3, shut: 0.5, lift: -0.5 },
  // "mm": lips together
  { wide: 0.95, open: 0, top: 0, shut: 0.9, lift: 0.4 },
  // "eh": half open
  { wide: 1.08, open: 4.6, top: 0.8, shut: 0.4, lift: 0.9 },
];
const REST: Viseme = { wide: 1, open: 0, top: 0, shut: 0, lift: 0 };
/** The shape a talking face holds when it may not move. */
const STILL_VISEME: Viseme = { wide: 1, open: 4, top: 0.6, shut: 0.3, lift: 0 };
/** A talking mouth is never narrower than this (half its width), so a tiny one can still speak. */
const SPEECH_WIDTH = 3.4;
/** An open sound pulls a smile or a frown straighter: the share lost at this much opening. */
const SPEECH_FLATTENS = 0.5;
const SPEECH_FULL_OPEN = 6.5;
/** A "w" of a mouth, talking, is a smile this deep for each unit of its wave; a "~" loses this share. */
const WAVE_SMILES = 1.8;
const SQUIGGLE_STRAIGHTENS = 0.8;
/** Each unit a sound opens the mouth lifts the brows this far; the second brow does this share. */
const BROWS_SPEAK = 0.16;
const BROW_LAGS = 0.7;
/** Talk stirs the fog this much faster, and each unit a sound opens the mouth swells it this much. */
const SPEECH_STIRS = 0.8;
const SPEECH_SWELLS = 0.008;
/** An open syllable lifts the head a touch and rounds the mouth's cut: units a unit of opening. */
const SPEECH_LIFT = 0.08;

/** The pose as it looks at one moment. */
export function livePose(pose: FacePose, moment: FaceMoment): FacePose {
  const live = { ...pose };
  speak(live, moment.speaking, moment.still ? STILL_VISEME : visemeAt(moment.time));
  if (moment.still) return live;

  const t = moment.time;

  // The whole face: breathing, hopping, swaying, shaking.
  const breath = wave(t, BREATH_HZ) * pose.breath;
  // A hop rises and lands softly: the square of a wave has no sharp turn at the ground.
  const hop = wave(t, BOUNCE_HZ) ** 2;
  const nod = pair(t, NOD_HZ) * pose.nod;
  // The body carries all of it: it shakes, hops, and swells and settles with each breath. At the
  // top of a hop it is stretched tall, and on landing it squashes wide, as anything soft does.
  const stretch = (hop - HOP_MIDDLE) * pose.bounce * HOP_STRETCH + breath * BREATH_SWELLS;
  live.bodyX += pair(t, TREMBLE_HZ) * pose.tremble;
  live.bodyY += Math.abs(nod) * NOD_SINK - hop * pose.bounce * HOP_HEIGHT;
  live.bodyTall *= 1 + stretch;
  live.bodyWide *= 1 - stretch;
  live.tilt += nod;

  // Its look: the eyes lead and the mouth follows, so the features slide against each other.
  const look = lookAt(t);
  const lookX = look.x * pose.wander;
  const lookY = look.y * pose.wander * WANDER_Y_SHARE;
  live.shiftX += lookX;
  live.shiftY += lookY;
  live.mouthX -= lookX * (1 - MOUTH_FOLLOWS);
  live.mouthY -= lookY * (1 - MOUTH_FOLLOWS);
  live.eyeGap -= Math.abs(lookX) * TURN_NARROWS;

  // Laughter is never held: the mouth and the head bob with each "ha", in bursts, and the eyes
  // squeeze tighter on each one. A talking face laughs between its words, not over them.
  const ha = laughAt(t) * pose.laugh * (1 - moment.speaking);
  live.mouthOpen *= 1 - ha * LAUGH.shuts;
  live.bodyY += ha * LAUGH.drops;
  live.bodyTall *= 1 - ha * LAUGH.squashes;
  live.bodyWide *= 1 + ha * LAUGH.squashes;
  live.leftBend -= ha * LAUGH.squints;
  live.rightBend -= ha * LAUGH.squints;

  // The fog beats, where the mood has a heart in it: two quick swells and a rest.
  live.fogSpread += pose.fogPulse * beatAt(t);

  // A tongue stuck out is held, not hung: as the head leans one way its tip gives a little the
  // other, and it is never quite still.
  live.tongueBend +=
    (live.tilt + live.mouthTilt) * TONGUE_HANGS +
    wave(t, TONGUE_SWAY.hz) * TONGUE_SWAY.far;

  // Tears: one wells, rolls down and is gone, and the next wells after it.
  live.tearFall = pose.tears > 0 ? (t * TEAR_HZ) % 1 : 0;

  // A quiet mouth may quiver; a talking one is busy with its words.
  live.mouthSquiggle += wave(t, QUIVER_HZ) * pose.quiver * (1 - moment.speaking);

  // A blink: the eye is pressed flat into a line, a little wider and sagging, and springs back.
  const shut = Math.max(blinkAt(t) * pose.blink, blinkPulse(moment.sinceChange));
  live.leftHeight *= 1 - shut;
  live.rightHeight *= 1 - shut;
  live.leftWidth *= 1 + shut * BLINK_WIDENS;
  live.rightWidth *= 1 + shut * BLINK_WIDENS;
  live.leftBend -= shut * BLINK_SAGS;
  live.rightBend -= shut * BLINK_SAGS;
  return live;
}

/** How shut the eyes are at a time, 0–1: mostly 0, with a quick close and open now and then. */
export function blinkAt(time: number): number {
  return Math.max(
    blinkPulse(time % BLINK_EVERY_S),
    blinkPulse(time % SECOND_BLINK_EVERY_S),
  );
}

/** Where the look is at a time, each way −1 to 1: held, then moved quickly to the next place. */
function lookAt(time: number): { x: number; y: number } {
  const beat = time / LOOK_HOLD_S;
  const count = Math.floor(beat);
  const from = lookOf(count - 1);
  const to = lookOf(count);
  const share = Math.min(((beat - count) * LOOK_HOLD_S) / LOOK_MOVE_S, 1);
  const eased = share * share * (1 + 2 * (1 - share));
  return { x: from.x + (to.x - from.x) * eased, y: from.y + (to.y - from.y) * eased };
}

/** The `count`-th place it looks: at you, or somewhere scattered. */
function lookOf(count: number): { x: number; y: number } {
  if (scatteredShare(count * LOOK_SEED) < LOOK_AT_YOU) return { x: 0, y: 0 };
  return {
    x: scatteredShare(count) * 2 - 1,
    y: scatteredShare(count + LOOK_SEED) * 2 - 1,
  };
}

/**
 * A count scattered into a share 0–1 that looks random and is the same every time, so a face
 * does the same things at the same moments on every load (lib/face-gestures picks by it too).
 * A count of 0 always gives 0.
 */
export function scatteredShare(count: number): number {
  const scattered = Math.sin(count * SCATTER.step) * SCATTER.spread;
  return scattered - Math.floor(scattered);
}

/** How far into a "ha" a laughing face is at a time, 0–1: quick beats inside slower bursts. */
export function laughAt(time: number): number {
  const burst = Math.max(wave(time, LAUGH.burstHz), 0);
  const beat = (1 + wave(time, LAUGH.hz)) / 2;
  return beat * Math.sqrt(burst);
}

/** How far into a beat the fog is at a time, 0–1: a double beat, as a heart's, then a rest. */
function beatAt(time: number): number {
  const through = (time * BEAT.hz) % 1;
  const swell = (at: number) => Math.max(1 - Math.abs(through - at) / BEAT.lasts, 0) ** 2;
  return Math.max(swell(BEAT.first), swell(BEAT.second) * BEAT.softer);
}

/** The shape the lips have at a time: one of the shapes of speech, flowing into the next. */
function visemeAt(time: number): Viseme {
  const beat = time * VISEME_HZ;
  const count = Math.floor(beat);
  const from = visemeOf(count);
  const to = visemeOf(count + 1);
  const share = beat - count;
  // Eased at both ends: each shape is held a moment, as a spoken sound is.
  const eased = share * share * (1 + 2 * (1 - share));
  const mix = (start: number, end: number) => start + (end - start) * eased;
  return {
    wide: mix(from.wide, to.wide),
    open: mix(from.open, to.open),
    top: mix(from.top, to.top),
    shut: mix(from.shut, to.shut),
    lift: mix(from.lift, to.lift),
  };
}

/** Which shape the `count`-th sound takes: scattered, the same every time, and not the last one's. */
function visemeOf(count: number): Viseme {
  const index = scatter(count);
  const fresh = index === scatter(count - 1) ? (index + 1) % VISEMES.length : index;
  return VISEMES[fresh] ?? REST;
}

/** A count scattered over the shapes of speech. */
function scatter(count: number): number {
  return Math.floor(scatteredShare(count) * VISEMES.length);
}

/** Shapes the mouth as a sound does, over whatever shape the expression gave it. */
function speak(live: FacePose, speaking: number, viseme: Viseme): void {
  if (speaking <= 0) return;
  const kept = 1 - viseme.shut * speaking;
  const width = Math.max(live.mouthWidth, SPEECH_WIDTH);
  live.mouthWidth += (width * viseme.wide - live.mouthWidth) * speaking;
  live.mouthOpen = live.mouthOpen * kept + viseme.open * speaking;
  live.mouthTop = live.mouthTop * kept + viseme.top * speaking;
  live.mouthCurve *=
    1 - Math.min(viseme.open / SPEECH_FULL_OPEN, 1) * SPEECH_FLATTENS * speaking;
  // A mouth drawn as a "w" or a "~" cannot be opened and stay friendly: talking, it straightens,
  // a "w" into the smile it was, and takes its shape back when the face falls quiet.
  live.mouthCurve += Math.abs(live.mouthWave) * WAVE_SMILES * speaking;
  live.mouthWave *= 1 - speaking;
  live.mouthSquiggle *= 1 - SQUIGGLE_STRAIGHTENS * speaking;
  live.tongueLift += viseme.lift * speaking;
  // The brows talk too: they go up on the open, stressed sounds and settle between them, one a
  // little more than the other, as nobody's two brows keep step.
  live.leftBrowLift += viseme.open * BROWS_SPEAK * speaking;
  live.rightBrowLift += viseme.open * BROWS_SPEAK * BROW_LAGS * speaking;
  // Nobody talks with their tongue out: it goes in for the words.
  live.tongueOut *= 1 - speaking;
  // The fog inside is stirred by talk, and swells a little on each open sound.
  live.fogStir += SPEECH_STIRS * speaking;
  live.fogSpread += viseme.open * SPEECH_SWELLS * speaking;
  live.shiftY -= viseme.open * SPEECH_LIFT * speaking;
}

function blinkPulse(sinceStart: number): number {
  return sinceStart < BLINK_S ? Math.sin((sinceStart / BLINK_S) * Math.PI) : 0;
}

function wave(time: number, hz: number): number {
  return Math.sin(time * hz * TURN);
}

/** Two waves that never line up, the second smaller: motion that does not repeat. */
function pair(time: number, hz: { main: number; second: number }): number {
  return wave(time, hz.main) + wave(time, hz.second) * SECOND_WAVE;
}

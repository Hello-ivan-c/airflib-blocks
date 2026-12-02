/**
 * faceStates: the faces for what an agent is doing, as apart from what it feels
 * (lib/face-emotions): greeting you, listening, working, having done it, having got it wrong. Each
 * is a pose (lib/face-pose) written as what differs from the base face.
 * Docs: https://airflib.com/docs/lib#face-states
 */

import { GOLDEN, LILAC, PEACH, SKY, SUNNY } from "./face-palette";
import { bothBrows, bothEyes, type FacePose, BASE_FACE } from "./face-pose";

export const AGENT_STATES = [
  "greeting",
  "listening",
  "working",
  "success",
  "error",
] as const;

export type AgentState = (typeof AGENT_STATES)[number];

export const STATE_FACES: Record<AgentState, FacePose> = {
  // Brows up, an open smile, the body leaning over to you.
  greeting: {
    ...BASE_FACE,
    fogFlowY: -0.7,
    fogRough: 1.1,
    fogStir: 1.6,
    ...SUNNY,
    ...bothBrows({ lift: 8, bend: 1.7 }),
    mouthY: 3,
    mouthWidth: 5.5,
    mouthCurve: 5,
    mouthOpen: 4,
    tilt: -7,
    bounce: 0.2,
  },

  // All attention: eyes a little wide, brows up, the head on one side, everything held still.
  listening: {
    ...BASE_FACE,
    fogRough: 0.6,
    fogStir: 0.8,
    fogSpread: 0.78,
    ...SKY,
    ...bothBrows({ lift: 7.8, bend: 1.5 }),
    ...bothEyes({ width: 3.3, height: 3.6 }),
    mouthWidth: 2.6,
    mouthCurve: 2,
    tilt: 7,
    wander: 0.2,
    nod: 1.2,
  },

  // Head down over the work: lids half down, brows drawn, mouth pressed, and the fog gathered
  // up and churning.
  working: {
    ...BASE_FACE,
    fogFlowX: 1.2,
    fogRough: 1.5,
    fogStir: 2.4,
    fogSpread: 0.7,
    fogDrop: -0.14,
    ...LILAC,
    ...bothBrows({ lift: 5.6, tilt: 8, bend: 0.4 }),
    ...bothEyes({ lid: 0.4 }),
    shiftY: 6,
    mouthY: 7,
    mouthWidth: 2.4,
    wander: 0.3,
    blink: 0.6,
  },

  // Eyes arched shut over the widest smile it has, and a hop.
  success: {
    ...BASE_FACE,
    fogFlowY: -1.3,
    fogRough: 1.4,
    fogPulse: 0.04,
    fogStir: 2,
    fogSpread: 0.92,
    ...GOLDEN,
    bodyTall: 38,
    ...bothBrows({ lift: 8, bend: 1.8 }),
    ...bothEyes({ width: 4.6, height: 0, bend: 3.4 }),
    mouthY: 3,
    mouthWidth: 7,
    mouthCurve: 7.5,
    bounce: 0.25,
    blink: 0,
  },

  // Sorry: brows up in the middle, the look down and aside, a wavering mouth, the body sunk.
  error: {
    ...BASE_FACE,
    fogFlowY: 0.6,
    fogRough: 1.4,
    fogStir: 0.6,
    fogSpread: 0.64,
    fogDrop: 0.16,
    ...PEACH,
    bodyTall: 33,
    bodyWide: 41,
    bodySag: 0.85,
    ...bothBrows({ lift: 6.4, tilt: -22, bend: 0.8 }),
    ...bothEyes({ lid: 0.3, tilt: -8 }),
    shiftX: -2,
    shiftY: 5,
    mouthY: 8,
    mouthWidth: 4.5,
    mouthSquiggle: 1.8,
    quiver: 0.1,
    wander: 0.3,
  },
};

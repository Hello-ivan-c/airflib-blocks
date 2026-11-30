/**
 * useVelocityStrain: writes a signed strain custom property from value velocity.
 * Fast positive change → compress; fast negative → stretch. Decays when idle.
 * `kick()` applies an immediate impulse (no waiting on rAF) so a flick never
 * lands with strain stuck at 0. Docs: https://airflib.com/docs/lib#use-velocity-strain
 */
"use client";

import { type RefObject, useCallback, useEffect, useRef } from "react";

export interface UseVelocityStrainOptions {
  /** Element that receives the custom property. */
  target: RefObject<HTMLElement | null>;
  /** Ref holding the latest scrubbed value (updated by the caller). */
  valueRef: RefObject<number>;
  /** CSS custom property name. @default --strain */
  property?: string;
  /** Peak |strain|. @default 0.055 */
  max?: number;
  /** Value/second that maps to full strain. @default 2.4 */
  velocityRef?: number;
  /** How quickly strain follows the target on release. @default 16 */
  follow?: number;
  /** How quickly idle velocity fades. @default 12 */
  velocityDecay?: number;
  /** |velocity| below this aims at 0 — slow scrub stays dry. @default 0 */
  deadzone?: number;
}

const MS_PER_SECOND = 1000;
const MAX_FRAME_DT_S = 0.032;
const MIN_FRAME_DT_S = 0.001;
const STRAIN_IDLE = 0.0005;
const VELOCITY_IDLE = 0.02;
const STRAIN_DIGITS = 4;
const DEFAULT_STRAIN_MAX = 0.055;
const DEFAULT_VELOCITY_REF = 2.4;
const DEFAULT_FOLLOW = 16;
const DEFAULT_VELOCITY_DECAY = 12;
const DEFAULT_DEADZONE = 0;
/** Progress delta that maps to a full impulse squash. */
const IMPULSE_REF = 0.5;
const IMPULSE_GAIN = 0.55;

/**
 * Returns `kick` — call after the value ref changes so strain wakes.
 */
export function useVelocityStrain({
  target,
  valueRef,
  property = "--strain",
  max = DEFAULT_STRAIN_MAX,
  velocityRef: velocityScale = DEFAULT_VELOCITY_REF,
  follow = DEFAULT_FOLLOW,
  velocityDecay = DEFAULT_VELOCITY_DECAY,
  deadzone = DEFAULT_DEADZONE,
}: UseVelocityStrainOptions): () => void {
  const frameRef = useRef(0);
  const sampleRef = useRef(valueRef.current);
  const strainRef = useRef(0);
  const velRef = useRef(0);
  const prevTRef = useRef(0);
  const optsRef = useRef({
    property,
    max,
    velocityScale,
    follow,
    velocityDecay,
    deadzone,
  });

  useEffect(() => {
    optsRef.current = { property, max, velocityScale, follow, velocityDecay, deadzone };
  }, [property, max, velocityScale, follow, velocityDecay, deadzone]);

  const write = useCallback(
    (next: number) => {
      strainRef.current = next;
      target.current?.style.setProperty(
        optsRef.current.property,
        next.toFixed(STRAIN_DIGITS),
      );
    },
    [target],
  );

  const step = useCallback(
    (time: number) => {
      const {
        max: peak,
        velocityScale: scale,
        follow: followRate,
        velocityDecay: decay,
        deadzone: zone,
      } = optsRef.current;
      const prevT = prevTRef.current || time;
      const dt = Math.min(
        MAX_FRAME_DT_S,
        Math.max(MIN_FRAME_DT_S, (time - prevT) / MS_PER_SECOND),
      );
      prevTRef.current = time;

      const next = valueRef.current;
      const prev = sampleRef.current;
      let vel = velRef.current;
      let strain = strainRef.current;

      if (next !== prev) {
        vel = (next - prev) / dt;
        sampleRef.current = next;
      } else {
        vel *= Math.exp(-decay * dt);
      }
      velRef.current = vel;

      const excess = Math.max(0, Math.abs(vel) - zone);
      const aim = Math.max(-1, Math.min(1, (Math.sign(vel) * excess) / scale)) * peak;
      strain += (aim - strain) * (1 - Math.exp(-followRate * dt));
      strain = Math.max(-peak, Math.min(peak, strain));

      if (Math.abs(strain) < STRAIN_IDLE && Math.abs(vel) < VELOCITY_IDLE) {
        write(0);
        velRef.current = 0;
        frameRef.current = 0;
        return;
      }

      write(strain);
      frameRef.current = requestAnimationFrame(step);
    },
    [valueRef, write],
  );

  const kick = useCallback(() => {
    const { max: peak, velocityScale: scale, deadzone: zone } = optsRef.current;
    const next = valueRef.current;
    const prev = sampleRef.current;
    const time = performance.now();

    if (next !== prev) {
      const delta = next - prev;
      const dt = Math.min(
        MAX_FRAME_DT_S,
        Math.max(MIN_FRAME_DT_S, (time - (prevTRef.current || time)) / MS_PER_SECOND),
      );
      const vel = delta / dt;
      velRef.current = vel;
      sampleRef.current = next;
      prevTRef.current = time;

      /* Immediate impulse — must land this frame, not on the next rAF. */
      const spike = Math.max(-1, Math.min(1, delta / IMPULSE_REF)) * peak * IMPULSE_GAIN;
      const excess = Math.max(0, Math.abs(vel) - zone);
      const fromVel = Math.max(-1, Math.min(1, (Math.sign(vel) * excess) / scale)) * peak;
      const impulse = Math.abs(spike) > Math.abs(fromVel) ? spike : fromVel;
      if (Math.abs(impulse) > Math.abs(strainRef.current)) write(impulse);
      else write(strainRef.current);
    }

    if (frameRef.current !== 0) return;
    prevTRef.current = time;
    frameRef.current = requestAnimationFrame(step);
  }, [valueRef, write, step]);

  useEffect(
    () => () => {
      if (frameRef.current === 0) return;
      cancelAnimationFrame(frameRef.current);
      frameRef.current = 0;
    },
    [],
  );

  return kick;
}

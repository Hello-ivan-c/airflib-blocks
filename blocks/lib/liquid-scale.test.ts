import { describe, expect, it } from "vitest";

import {
  depthShare,
  elasticityShare,
  frostPx,
  gravityPx,
  refractionPx,
  saturationFactor,
} from "./liquid-scale";

const NONE = 0;
const HALF = 50;
const FULL = 100;
const PAST_FULL = 140;
const BELOW_NONE = -20;

describe("liquidScale", () => {
  it("turns each share into what the glass is drawn with, end to end", () => {
    expect(gravityPx(NONE)).toBe(0);
    expect(gravityPx(FULL)).toBe(48);
    expect(refractionPx(NONE)).toBe(0);
    expect(refractionPx(FULL)).toBe(120);
    expect(saturationFactor(NONE)).toBe(1);
    expect(saturationFactor(FULL)).toBe(2.5);
    expect(elasticityShare(NONE)).toBe(0);
    expect(elasticityShare(FULL)).toBe(1);
    expect(frostPx(NONE)).toBe(0.5);
    expect(frostPx(FULL)).toBe(12);
    expect(depthShare(HALF)).toBe(1);
  });

  it("is linear in between", () => {
    expect(gravityPx(HALF)).toBe(24);
    expect(refractionPx(HALF)).toBe(60);
    expect(saturationFactor(HALF)).toBe(1.75);
    expect(elasticityShare(HALF)).toBe(0.5);
  });

  it("holds a share outside 0–100 at the nearest end", () => {
    expect(gravityPx(PAST_FULL)).toBe(48);
    expect(refractionPx(BELOW_NONE)).toBe(0);
    expect(saturationFactor(PAST_FULL)).toBe(2.5);
    expect(elasticityShare(BELOW_NONE)).toBe(0);
  });
});

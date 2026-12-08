import { afterEach, describe, expect, it } from "vitest";

import { cssTime, parseCssTime } from "./css-time";

const GLIDE = "--glide";

function elementWith(style: string): HTMLElement {
  const element = document.createElement("div");
  element.setAttribute("style", style);
  document.body.append(element);
  return element;
}

describe("cssTime", () => {
  afterEach(() => {
    document.body.replaceChildren();
  });

  it("reads milliseconds and seconds, as a stylesheet or a computed style writes them", () => {
    expect(parseCssTime("288ms")).toBe(288);
    expect(parseCssTime("0.36s")).toBe(360);
    expect(parseCssTime(" .5s ")).toBe(500);
    expect(parseCssTime("0s")).toBe(0);
  });

  it("takes nothing else for a time: a sum not worked out, a list, a bare number", () => {
    expect(parseCssTime("calc(480ms * 0.75)")).toBeUndefined();
    expect(parseCssTime("0.3s, 0.2s")).toBeUndefined();
    expect(parseCssTime("360")).toBeUndefined();
    expect(parseCssTime("")).toBeUndefined();
  });

  it("follows the time the page set on the element, longer or shorter than ours", () => {
    expect(cssTime(elementWith(`${GLIDE}: 0.72s`), GLIDE)).toBe(720);
    expect(cssTime(elementWith(`${GLIDE}: 120ms`), GLIDE)).toBe(120);
  });

  it("waits for nothing where there is no time to read", () => {
    expect(cssTime(null, GLIDE)).toBe(0);
    expect(cssTime(elementWith(""), GLIDE)).toBe(0);
    expect(cssTime(elementWith(`${GLIDE}: -1s`), GLIDE)).toBe(0);
  });
});

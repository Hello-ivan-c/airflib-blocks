import { afterEach, describe, expect, it } from "vitest";

import { paintsOver } from "./liquid-over";

function add(parent: Element, style = ""): HTMLElement {
  const element = document.createElement("div");
  element.style.cssText = style;
  parent.append(element);
  return element;
}

describe("paintsOver", () => {
  afterEach(() => {
    document.body.replaceChildren();
  });

  it("counts a cursor stacked over the glass, and what is inside it", () => {
    const glass = add(add(document.body, "position:absolute"));
    const cursor = add(document.body, "position:absolute;z-index:40");

    expect(paintsOver(cursor, glass)).toBe(true);
    expect(paintsOver(add(cursor), glass)).toBe(true);
  });

  it("never the page under it, however late it comes", () => {
    const glass = add(document.body, "position:relative;z-index:1");

    expect(paintsOver(add(document.body), glass)).toBe(false);
    expect(paintsOver(add(document.body, "position:absolute"), glass)).toBe(false);
  });

  it("compares with the layer the glass itself is lifted to", () => {
    const glass = add(add(document.body, "position:fixed;z-index:50"));

    expect(paintsOver(add(document.body, "position:absolute;z-index:40"), glass)).toBe(
      false,
    );
    expect(paintsOver(add(document.body, "position:absolute;z-index:60"), glass)).toBe(
      true,
    );
  });

  it("never an element that holds the glass", () => {
    const holder = add(document.body, "position:fixed;z-index:9");

    expect(paintsOver(holder, add(holder))).toBe(false);
  });
});

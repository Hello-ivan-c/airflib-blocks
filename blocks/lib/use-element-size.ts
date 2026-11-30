/**
 * useElementSize: an element's size in its own CSS px, kept as it changes; a scaled ancestor does
 * not count. Until it is measured (the server's frame) it is the size it was given to start with.
 * Docs: https://airflib.com/docs/lib#use-element-size
 */
"use client";

import { type RefObject, useLayoutEffect, useState } from "react";

export interface ElementSize {
  width: number;
  height: number;
}

export function useElementSize(
  ref: RefObject<Element | null>,
  start: ElementSize,
  /** Whether the element is drawn now: one that comes back is measured again. */
  drawn: boolean,
): ElementSize {
  const [size, setSize] = useState(start);
  useLayoutEffect(() => {
    const element = ref.current;
    if (!drawn || !element) return undefined;
    const take = () => {
      const width = element.clientWidth;
      const height = element.clientHeight;
      if (width === 0 || height === 0) return;
      setSize((was) =>
        was.width === width && was.height === height ? was : { width, height },
      );
    };
    take();
    if (typeof ResizeObserver === "undefined") return undefined;
    const observer = new ResizeObserver(take);
    observer.observe(element);
    return () => {
      observer.disconnect();
    };
  }, [ref, drawn]);
  return size;
}

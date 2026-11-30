/**
 * useMergedRef: one ref callback that fills a block's own ref and the `ref` its caller passed, so a
 * block that needs its root element still hands that element to whoever asked for it.
 * Docs: https://airflib.com/docs/lib#use-merged-ref
 */
"use client";

import { type Ref, type RefCallback, type RefObject, useCallback } from "react";

export function useMergedRef<Element>(
  own: RefObject<Element | null>,
  outer: Ref<Element> | undefined,
): RefCallback<Element> {
  return useCallback(
    (node: Element | null) => {
      own.current = node;
      if (typeof outer === "function") outer(node);
      else if (outer) outer.current = node;
    },
    [own, outer],
  );
}

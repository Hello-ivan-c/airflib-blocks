/**
 * ScreenLayer: where a screen that opens over the page is drawn. Given an element, the screen
 * covers that element; given nothing, it covers the viewport from a fixed layer, so it opens in view
 * however far the page is scrolled. An element still to come (`null`) draws nothing until it exists.
 * Docs: https://airflib.com/docs/lib#screen-layer
 */
"use client";

import { type CSSProperties, type ReactNode, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";

export interface ScreenLayerProps {
  /** The element the screen covers (positioned, not static); `null` until it mounts. Omit for the viewport. */
  root?: HTMLElement | null | undefined;
  /** Shared tokens the screen needs from the block it belongs to, since it is drawn outside it. */
  style?: CSSProperties | undefined;
  /**
   * The flow it belongs to. The wrapper is `.<flow>__layer`, with `data-viewport` over the viewport
   * (for the flow to fix in place) and `data-flow`, so a customer's `[data-flow="…"] .part` reaches
   * a part drawn here as it reaches the parts inside the flow.
   */
  flow: string;
  children: ReactNode;
}

export function ScreenLayer({ root, style, flow, children }: ScreenLayerProps) {
  // The server has no document to draw into: the layer appears once the page is live.
  const live = useSyncExternalStore(subscribeNever, isLive, isNotLive);
  if (!live || root === null) return null;
  return createPortal(
    <div
      className={`${flow}__layer`}
      style={style}
      data-viewport={root === undefined ? "" : undefined}
      data-flow={flow}
    >
      {children}
    </div>,
    root ?? document.body,
  );
}

function subscribeNever(): () => void {
  return () => undefined;
}

function isLive(): boolean {
  return true;
}

function isNotLive(): boolean {
  return false;
}

/**
 * restWhileCovered: for what moves under a screen that opens over it (typed hints under a search
 * screen). It rests only once the screen covers it and moves again only once the screen has gone,
 * so nothing is seen to stop or start. The timing lives here, so it redraws what is under the
 * screen alone, never the screen moving over it.
 * Docs: https://airflib.com/docs/lib#rest-while-covered
 */
"use client";

import type { ReactNode } from "react";

import { useLaggedValue } from "./use-lagged-value";

/** An opening screen has covered what is under it by then; a closing one has gone. */
const COVERS_MS = 240;
const GONE_MS = 450;

export function RestWhileCovered({
  open,
  children,
}: {
  open: boolean;
  /** Draws what is covered, told whether it rests. */
  children: (rests: boolean) => ReactNode;
}) {
  const [covered] = useLaggedValue(open, COVERS_MS);
  const [, leaving] = useLaggedValue(open, GONE_MS);
  return children(open ? covered : leaving);
}

/**
 * The public types of Bot emotions and avatar: its props, the names `emotion` takes, a pose of your own and
 * the parts you can redraw.
 * Docs: https://airflib.com/components/agent-emotions
 */
import type { ComponentPropsWithRef } from "react";

import type { BlockStyle } from "../../lib/css-variables";
import type { Emotion } from "../../lib/face-emotions";
import type { FaceParts } from "../../lib/face-paths";
import type { FacePose } from "../../lib/face-pose";

export type { Emotion, FaceParts, FacePose };

export interface AgentEmotionsProps extends ComponentPropsWithRef<"div"> {
  /** Inline style; its CSS tokens go in as they are, with no cast. @default undefined */
  style?: BlockStyle;
  /**
   * The expression: one of the named ones, or a pose of your own (`FacePose`, lib/face-pose).
   * Changing it turns the face from where it is now, even mid-change.
   * @default "neutral"
   */
  emotion?: Emotion | FacePose;
  /** Whether it is talking: the lips take the shapes of speech, over any expression. @default false */
  speaking?: boolean;
  /** Whether the body is drawn; without it, the face is drawn straight on your page. @default true */
  body?: boolean;
  /** Whether the eyes are drawn, with the light in them and their tears. @default true */
  eyes?: boolean;
  /** Whether the brows are drawn. @default true */
  brows?: boolean;
  /** Whether the mouth is drawn, and the tongue in it or stuck out of it. @default true */
  mouth?: boolean;
  /**
   * How large the body is, 0–100: 50 as designed, 0 half of that, 100 half as large again. The face
   * stays its own size on it (`faceSize`). Means nothing without `body`. @default 50
   */
  bodySize?: number;
  /**
   * How large the face is, its eyes, brows and mouth together, 0–100: 50 as designed, 0 half of
   * that, 100 half as large again, whatever the body's size. @default 50
   */
  faceSize?: number;
  /**
   * Your own drawing of any part: `eye`, `brow`, `mouth`, `tongue`, `lick` (the tongue stuck out)
   * or `tear`, each a function from the pose at this moment to that part's shape (`FaceParts`,
   * lib/face-paths). The parts you leave out are drawn as ours, and all of them keep moving,
   * blinking and talking.
   * @default undefined
   */
  parts?: Partial<FaceParts>;
}

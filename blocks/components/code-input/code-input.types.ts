/**
 * The public types of Code input: its props and the words it shows.
 * Docs: https://airflib.com/components/code-input
 */
import type { ComponentPropsWithRef } from "react";

import type { BlockStyle } from "../../lib/css-variables";

/** Own paint, locked: it does not follow the page theme. */
export type CodeInputTone = "light" | "dark";

/** Every word the input shows; pass any of them to translate or reword. */
export interface CodeInputLabels {
  /** The field's name, read by screen readers; not shown, as the boxes say what they are. */
  label: string;
  /** Said to screen readers, never shown, when `error` is `true`. */
  error: string;
  /** Over the boxes run together when `success` is `true`. */
  success: string;
  /** Said to screen readers then: the short word alone would not say what was confirmed. */
  successSaid: string;
  /** Said while `checking`. */
  checking: string;
  /** Said when a letter is typed into a code of digits. */
  digitsOnly: string;
  /** Said when a sign or a space is typed into a code of letters and digits. */
  lettersAndDigitsOnly: string;
  /** Before the countdown: "Send again in 0:27". */
  resendIn: string;
  /** The button once the countdown reaches zero. */
  resend: string;
}

export interface CodeInputProps extends Omit<
  ComponentPropsWithRef<"div">,
  "children" | "defaultValue" | "onChange" | "autoFocus"
> {
  /** Inline style; its CSS tokens go in as they are, with no cast. @default undefined */
  style?: BlockStyle;
  /** How many characters the code has, one box each: 4, 5, 6 and 8 are usual. @default 6 */
  length?: number;
  /**
   * Letters as well as digits (a voucher, a backup code): typed in either case and shown as capitals,
   * with the full keyboard. Off, numbers only (an SMS code), with the number pad. @default false
   */
  letters?: boolean;
  /** Hides the code as a PIN does: a key typed shows a moment, a whole code arriving none, then each melts into a dot. @default false */
  masked?: boolean;
  /** The code typed so far, controlled; letters as capitals. Pair with `onValueChange`. @default undefined */
  value?: string;
  /** The code it starts with, uncontrolled. @default "" */
  defaultValue?: string;
  /** Fired with the code after every change: a key, a delete, a paste, an autofill. */
  onValueChange?: (code: string) => void;
  /** Fired once every box is filled, with the whole code: check it here. */
  onComplete?: (code: string) => void;
  /**
   * A code you already hold for this person (the WebOTP API, your app's own SMS reader). While the
   * field is empty it is a button that takes it: a tap (or reaching it by keyboard) fills the boxes
   * at once, with no focus or caret. @default undefined
   */
  suggestedCode?: string;
  /**
   * Your server's answer, wrong. Its characters turn red, the row shakes, they fall out, and the code is
   * emptied (`onValueChange("")`) for another try. `true` says `labels.error` to screen readers (it is
   * never shown: the falling red characters show it); a string says that instead ("Too many tries"). Set it back to `false` once the visitor types again.
   * @default false
   */
  error?: boolean | string;
  /**
   * Your server's answer, right. Box by box the boxes run together into one, the characters rise away and
   * `labels.success` ("Confirmed") comes up in their place behind a check; a string says that instead.
   * @default false
   */
  success?: boolean | string;
  /**
   * Your server is checking the code: set it `true` from `onComplete` until your request answers,
   * then set `error` or `success` from the answer. The characters soften and a wave runs through
   * them, and the field takes no keys; an answer that comes mid-wave waits for that pass to end, so
   * it never cuts the motion off. No request to wait for? Leave it out: the answer shows at once.
   * @default false
   */
  checking?: boolean;
  /** Greys it out and takes no input. @default false */
  disabled?: boolean;
  /** Focuses the boxes when they appear, so the keyboard opens at once. @default false */
  autoFocus?: boolean;
  /** Name of the field, for a form that submits it. @default undefined */
  name?: string;
  /** Shows the "send again" countdown and button under the boxes. @default true */
  resend?: boolean;
  /** Seconds before the code may be sent again; it restarts from this after each send. @default 30 */
  resendIn?: number;
  /** Fired when "send again" is pressed: send a new code here. */
  onResend?: () => void;
  /** Light or dark paint. It does not follow the page theme. @default "light" */
  tone?: CodeInputTone;
  /** Corner radius of each box, in pixels. @default 12 */
  radius?: number;
  /**
   * How springy the boxes are as they run together into one and part again, in percent: 0 all but
   * firm, 100 a jelly. @default 50
   */
  elasticity?: number;
  /** Your own sound (`lib/use-sound`, silent as shipped) on the tap that takes the field, as characters go in and are deleted, on a refused one, on "send again", and on a wrong or right code. @default true */
  sound?: boolean;
  /** Words to show instead of the English defaults, any subset. @default English */
  labels?: Partial<CodeInputLabels>;
}

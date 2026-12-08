/**
 * The public types of the sign in flow: its props, what your backend is asked and answers, and
 * the props it hands each slot, so a part of your own takes exactly what the flow gives it.
 * Docs: https://airflib.com/flows/sign-in-flow
 */
import type {
  ComponentPropsWithRef,
  ComponentType,
  FocusEvent,
  MouseEvent,
  PointerEvent,
  ReactNode,
} from "react";

import type { AuthLabels } from "../../lib/auth-labels";
import type { AuthCodePurpose, AuthMode } from "../../lib/auth-steps";
import type { BlockStyle } from "../../lib/css-variables";
import type { SignInProvider } from "../../lib/provider-marks";
import type {
  AuthAccount,
  AuthBackend,
  AuthRefusal,
  AuthRoadScreen,
} from "../../lib/use-auth-road";

export type SignInFlowMode = AuthMode;
/**
 * A screen of the road: `start` asks who you are; `password` asks for it, or for a new one; `code`
 * proves the email or phone; `two-factor` asks for a second code; `reset`, `reset-code` and
 * `reset-password` are the forgotten password's road.
 */
export type SignInFlowScreen = AuthRoadScreen;
/** What a code is for: "sign-in", "sign-up", "two-factor" or "reset". */
export type SignInFlowCodePurpose = AuthCodePurpose;
export type SignInFlowTone = "light" | "dark";
/** Who the person signs in with: Apple, Google, or their organisation's single sign-on. */
export type SignInFlowProvider = SignInProvider;

/** What a person signs in with: an email, a phone number, or either, with a link to switch. */
export type SignInFlowIdentifier = "email" | "phone" | "either";

/**
 * Your backend's refusal: `{ error }`, the words to show under the field ("Wrong password", "That
 * code has expired"). A request that went well resolves with nothing.
 */
export type SignInFlowRefusal = AuthRefusal;
/** Who is signing in or up: `identifier` is the email, or the phone in E.164; `kind` says which. */
export type SignInFlowAccount = AuthAccount;
/** Every word the flow shows or says (lib/auth-labels); pass any subset in `labels`. */
export type SignInFlowLabels = AuthLabels;

/**
 * What the flow gives a field: one labelled input of the given kind, holding `value` and handing
 * every change back with whether it is whole (an email with its domain, a number with every
 * digit), and whether it was refused (`error`: it shows itself invalid; the flow says why under
 * it). `purpose` tells a password field whether it is typed again or made up now; `name` goes to
 * the input. With `focused` it takes the focus as it appears: the person has just come to its
 * screen.
 */
export interface SignInFlowFieldProps {
  type: "email" | "tel" | "password";
  label: string;
  /** What your backend gets as `identifier`: give a phone number as E.164 (`+31612345678`). */
  value: string;
  /**
   * Every change, and whether it is whole: an email with something before the `@` and a dot in
   * its domain, a phone number with every digit its country has, a password not empty. The flow
   * sends nothing until it is.
   */
  onValueChange: (value: string, whole: boolean) => void;
  /** Refused: show the field invalid; the flow writes why under it. */
  error: boolean;
  /** A provider's sign-in is under way: the field takes no typing meanwhile. */
  disabled: boolean;
  purpose: SignInFlowMode;
  name: string;
  focused: boolean;
  onFocus: () => void;
  /** The input's own blur event: the flow reads where the focus went. */
  onBlur: (event: FocusEvent<HTMLInputElement>) => void;
  tone: SignInFlowTone;
  sound: boolean;
}

/**
 * What the flow gives the code field: it holds `value`, says when the code is whole, shows the
 * wait, your backend's refusal and that the code was right (`success`: `true`, or the words to say
 * so as the road ends), and offers to send the code again. With `focused` it takes the focus as it
 * appears. `radius` is the flow's own, in pixels, for the corner of each box: the boxes round as
 * the fields and the buttons do.
 */
export interface SignInFlowCodeProps {
  value: string;
  /** Every change; `""` empties the boxes after a wrong code. */
  onValueChange: (code: string) => void;
  /** Once every box is filled: as many as your backend's codes have (the flow's own boxes take 6). */
  onComplete: (code: string) => void;
  /** Your backend is checking the code. */
  checking: boolean;
  /** Your backend refused the code: these words, under the boxes; empty it with `onValueChange("")`. */
  error: string | false;
  /** The code was right: `true`, or the words that say so as the road ends (`labels.done`). */
  success: string | boolean;
  /** Always on: offer "Send again", counting down from `resendIn` as the part appears and after each press. */
  resend: boolean;
  /** Seconds before the code may be sent again: the flow's `resendIn`. */
  resendIn: number;
  /** "Send again" was pressed: the flow asks your backend for a new code. The part's own words are yours. */
  onResend: () => void;
  focused: boolean;
  radius: number;
  tone: SignInFlowTone;
  sound: boolean;
}

/**
 * What the flow gives a button: the main one a screen is passed by (`kind: "main"`, your primary
 * button) and each provider's (`"provider"`, your secondary one). Keep `kind` to pick the look
 * and spread the rest onto a real `<button>` and draw `children` inside it: they are the words with the flow's own spinner and
 * check, and a provider's mark. The flow places the button, unfolds it, fades it while it waits
 * and gives its width; the look, the press and the focus ring are your button's.
 */
export interface SignInFlowButtonProps {
  /** Which look to draw: your primary button for `"main"`, your secondary one for `"provider"`. Not for the DOM. */
  kind: "main" | "provider";
  type: "submit" | "button";
  children: ReactNode;
  /** The main button while its field is not filled yet. */
  disabled?: boolean | undefined;
  /** A provider while another, or a request, is under way: it stays focusable and ignores presses. */
  "aria-disabled"?: true | undefined;
  /** Waiting for your backend or a provider. */
  "aria-busy"?: true | undefined;
  onClick?: (() => void) | undefined;
  /** Keeps the focus where it is, so the field's button does not fold away under the press. */
  onMouseDown: (event: MouseEvent<HTMLButtonElement>) => void;
  /** Plays the flow's press sound. */
  onPointerDown: (event: PointerEvent<HTMLButtonElement>) => void;
}

/**
 * The components this flow is made of. Pass your own to replace one: it receives the same props,
 * so the scenario keeps working. `button` is drawn for the main button and for each provider,
 * and the back button and the links under the fields stay the flow's own.
 */
export interface SignInFlowSlots {
  field?: ComponentType<SignInFlowFieldProps>;
  code?: ComponentType<SignInFlowCodeProps>;
  button?: ComponentType<SignInFlowButtonProps>;
}

export interface SignInFlowProps extends Omit<ComponentPropsWithRef<"div">, "style"> {
  /** Inline style; its CSS tokens go in as they are, with no cast. @default undefined */
  style?: BlockStyle;
  /**
   * Signing in or signing up. The flow draws no switch between the two: yours is a link, a tab or
   * a page of its own, and sets this. @default "sign-in"
   */
  mode?: SignInFlowMode;
  /** What a person signs in with (see `SignInFlowIdentifier`). @default "either" */
  identifier?: SignInFlowIdentifier;
  /** The provider buttons above the field, in this order; an empty list shows none. @default ["apple", "google"] */
  providers?: readonly SignInFlowProvider[];
  /** Asks for a password. Off, a code sent to the email or phone signs the person in and up. @default true */
  password?: boolean;
  /** Signing up: proves the email or phone with a code. @default true */
  confirm?: boolean;
  /**
   * Signing in: asks every person for a second code. Off, only those your `onSignIn` says. You
   * send that code yourself, as you answer the step before it. @default false
   */
  twoFactor?: boolean;
  /** Signing in: "Forgot password?" and its three screens. @default true */
  reset?: boolean;
  /**
   * A line under the first screen's field says the person agrees to your terms and privacy
   * policy, linking both: signing up, and signing in too, where a code or a provider can make the
   * account. @default false
   */
  terms?: boolean;
  /** Where "Terms" on the terms line leads. @default "/terms" */
  termsHref?: string;
  /** Where "Privacy Policy" on the terms line leads. @default "/privacy" */
  privacyHref?: string;
  /**
   * Called with the pressed provider: start its sign-in there. A promise keeps its button waiting:
   * resolved, the button shows a check; resolved with `{ error }` (the person closed the
   * provider's window, the provider refused) or rejected, the words show under the buttons and
   * the person can press again or use the field. `onDone` is not called for a provider: move on here. Left out, the buttons still show and a press does nothing, so pass `providers={[]}` until you wire one. @default undefined
   */
  onProvider?: (provider: SignInFlowProvider) => unknown;
  /**
   * Signs the person in. Answer `{ secondCode: true }` when this account signs in with a second
   * code: the flow asks for it next. Without a password step it is not called: the code is the
   * proof. @default a sample that accepts anything
   */
  onSignIn?: AuthBackend["onSignIn"];
  /** Makes the account, and sends the confirming code if `confirm` is on. @default a sample that accepts anything */
  onSignUp?: AuthBackend["onSignUp"];
  /** Sends a code: to sign in or up without a password, to reset one, and every "send again"; `purpose` says what for. @default a sample that sends nothing */
  onSendCode?: AuthBackend["onSendCode"];
  /** Checks a code; `purpose` says what it was for. @default a sample that accepts any code but zeros */
  onVerify?: AuthBackend["onVerify"];
  /** Saves the new password, proved by the code the person typed. @default a sample that accepts anything */
  onResetPassword?: AuthBackend["onResetPassword"];
  /**
   * Called once the road ends: the person is signed in or up. Move on from here: the flow has no
   * screen of its own for it, the last one stays and waits. @default undefined
   */
  onDone?: (result: SignInFlowAccount & { mode: SignInFlowMode }) => void;
  /** Called with every screen the flow moves to. @default undefined */
  onScreenChange?: (screen: SignInFlowScreen) => void;
  /** Light or dark paint, for the page behind; the flow has no fill of its own. @default "light" */
  tone?: SignInFlowTone;
  /** Corner radius of every component in the flow, in pixels. @default 24 */
  radius?: number;
  /**
   * Seconds before a code may be sent again. Match your backend's own limit per inbox, so the
   * countdown never offers a send it would refuse. @default 30
   */
  resendIn?: number;
  /** Your own sound (`lib/use-sound`, silent as shipped) in every part. @default true */
  sound?: boolean;
  /** Words to show instead of the English defaults, any subset. @default English */
  labels?: Partial<SignInFlowLabels>;
  /** Your own components in place of ours. @default the airflib components */
  slots?: SignInFlowSlots;
}

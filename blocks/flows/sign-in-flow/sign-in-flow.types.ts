/**
 * The public types of the sign in flow: its props, what your backend is asked and answers, and
 * the props it hands each slot, so a part of your own takes exactly what the flow gives it.
 * Docs: https://airflib.com/flows/sign-in-flow
 */
import type { ComponentPropsWithRef, ComponentType, FocusEvent } from "react";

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
  value: string;
  onValueChange: (value: string, whole: boolean) => void;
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
  onValueChange: (code: string) => void;
  onComplete: (code: string) => void;
  checking: boolean;
  error: string | false;
  success: string | boolean;
  resend: boolean;
  onResend: () => void;
  focused: boolean;
  radius: number;
  tone: SignInFlowTone;
  sound: boolean;
}

/**
 * The components this flow is made of. Pass your own to replace one: it receives the same props,
 * so the scenario keeps working. The provider buttons and the flow's other buttons are its own.
 */
export interface SignInFlowSlots {
  field?: ComponentType<SignInFlowFieldProps>;
  code?: ComponentType<SignInFlowCodeProps>;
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
   * Signing up, a line under the first screen's button says the person agrees to your terms and
   * privacy policy, linking both. @default false
   */
  terms?: boolean;
  /** Where "Terms" on the sign-up line leads. @default "/terms" */
  termsHref?: string;
  /** Where "Privacy Policy" on the sign-up line leads. @default "/privacy" */
  privacyHref?: string;
  /**
   * Called with the pressed provider: start its sign-in there. A promise keeps its button waiting:
   * resolved, the button shows a check; resolved with `{ error }` (the person closed the
   * provider's window, the provider refused) or rejected, the words show under the buttons and
   * the person can press again or use the field. @default undefined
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
  /** Your own sound (`lib/use-sound`, silent as shipped) in every part. @default true */
  sound?: boolean;
  /** Words to show instead of the English defaults, any subset. @default English */
  labels?: Partial<SignInFlowLabels>;
  /** Your own components in place of ours. @default the airflib components */
  slots?: SignInFlowSlots;
}

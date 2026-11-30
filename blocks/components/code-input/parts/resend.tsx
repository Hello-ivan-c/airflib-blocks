/**
 * Code input's "send again": the countdown, each place rolling on its own, then the button. It
 * steps aside while the code is checked or right: there is nothing to send again then.
 * Docs: https://airflib.com/components/code-input
 */
"use client";

import { RollingNote } from "../../../lib/rolling-note";
import { formatCountdown, useResendCountdown } from "../../../lib/use-resend-countdown";
import { playPressSound } from "../../../lib/use-sound";
import type { CodeInputLabels } from "../code-input.types";

/** The countdown's digits roll under the part's own prefix: they turn the other way. */
const PREFIX = "code-input-resend";

/** The countdown to "send again", then the button. Its own component, so a tick renders only it. */
export function CodeInputResend({
  seconds,
  labels,
  disabled,
  away,
  onResend,
  onPress,
}: {
  seconds: number;
  labels: CodeInputLabels;
  disabled: boolean;
  /** Out of sight, out of reach and unread, its room kept so nothing below moves. */
  away: boolean;
  onResend: (() => void) | undefined;
  onPress: () => void;
}) {
  const [secondsLeft, restart] = useResendCountdown(seconds);
  const time = formatCountdown(secondsLeft);

  return (
    <div className="code-input-resend" data-away={away ? "" : undefined} inert={away}>
      {secondsLeft > 0 ? (
        <p
          className="code-input-resend__wait"
          role="timer"
          aria-label={`${labels.resendIn} ${time}`}
        >
          <span aria-hidden="true">{labels.resendIn} </span>
          {/* Each place rolls on its own, so only the digits that change turn, as a drum's do. */}
          <span className="code-input-resend__time" aria-hidden="true">
            {Array.from(time, (char, place) => (
              <RollingNote key={place} prefix={PREFIX} text={char} />
            ))}
          </span>
        </p>
      ) : (
        <button
          type="button"
          className="code-input-resend__button"
          disabled={disabled}
          onPointerDown={(event) => {
            playPressSound(onPress, event);
          }}
          onClick={(event) => {
            playPressSound(onPress, event);
            onResend?.();
            restart();
          }}
        >
          {labels.resend}
        </button>
      )}
    </div>
  );
}

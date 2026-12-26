/**
 * The way back to the defaults, which confirms in place.
 *
 * Two plain presses rather than a form of its own, so it sits under the card
 * without nesting one form in another and never becomes the submit that Enter
 * on a switch would find. Revealing the question already needed JavaScript, so
 * dispatching the action from a handler costs nothing it had.
 */

"use client";

import { useState } from "react";
import { RESET_QUESTION } from "@/components/app/settings/notifications/notifications-form/notifications-form.labels";
import {
  CONFIRM_PRESS,
  QUIET_PRESS,
} from "@/components/app/settings/notifications/notifications-form/notifications-form.styles";

type ResetSettingsProps = {
  onReset: () => void;
  // What the action last answered. A new one puts the question away: the press
  // has done its work, and the notice above says what came of it.
  answer: unknown;
  disabled: boolean;
};

/** Renders the quiet press, which becomes its own question before it acts. */
export function ResetSettings({ onReset, answer, disabled }: Readonly<ResetSettingsProps>) {
  const [asking, setAsking] = useState(false);
  const [handled, setHandled] = useState(answer);

  // Adjusted in render rather than in an effect, the way React prescribes.
  if (handled !== answer) {
    setHandled(answer);
    setAsking(false);
  }

  if (!asking) {
    return (
      <button
        type="button"
        disabled={disabled}
        onClick={() => setAsking(true)}
        className={QUIET_PRESS}
      >
        Reset to defaults
      </button>
    );
  }

  return (
    <div className="gap-space-xs flex flex-col sm:flex-row sm:items-center">
      {/* Muted rather than red: nothing is destroyed that cannot be set again,
          which is why the press it reveals is neutral too. */}
      <p className="text-body-md text-muted-foreground">{RESET_QUESTION}</p>

      <div className="gap-space-xs flex flex-wrap items-center">
        <button type="button" onClick={onReset} disabled={disabled} className={CONFIRM_PRESS}>
          Reset
        </button>

        <button
          type="button"
          onClick={() => setAsking(false)}
          disabled={disabled}
          className={QUIET_PRESS}
        >
          Cancel
        </button>
      </div>
    </div>
  );
}

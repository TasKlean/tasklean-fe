/**
 * Where push stands on the device in front of the reader, on the screen whose
 * Push column is otherwise an account-wide preference that quietly does nothing
 * without it.
 *
 * The press is the only thing that raises the browser's prompt, deliberately:
 * Firefox rejects a request made without one and Safari allows it only during a
 * click, and a rejection is a refusal the browser never asks past again.
 */

"use client";

import { useEffect, useState } from "react";
import { removePushAction, savePushAction, vapidKeyAction } from "@/app/(app)/actions/actions";
import {
  BAND,
  FAILED,
  browserRefusal,
} from "@/components/app/settings/notifications/push-band/push-band.labels";
import { FormNotice } from "@/components/common/form-notice";
import type { PushState, PushSubscriptionBody } from "@/lib/push/push.types";
import {
  askPushPermission,
  dropPushSubscription,
  readPushState,
  registerPushWorker,
  subscribeToPush,
} from "@/lib/push/subscribe/subscribe";

const PRESS =
  "text-label-md bg-secondary text-secondary-foreground px-space-md focus-visible:ring-ring min-h-11 shrink-0 rounded-full transition-opacity hover:opacity-90 disabled:cursor-wait disabled:opacity-70 focus-visible:ring-2 focus-visible:outline-none";

const ROW = "gap-space-sm flex flex-col sm:flex-row sm:items-center sm:justify-between";

// A quiet state is a card rather than a notice: where a device happens to
// stand is not news, and the only tone `FormNotice` has for it is the warning
// coral, which reads as a fault on a screen somebody opened on purpose. Each
// state's fill and text are written once, two of either resolving in the
// stylesheet rather than here.
const CARD = {
  quiet: "bg-muted text-foreground border-border rounded-xl border",
  warning: "bg-warning-subtle text-warning-subtle-foreground rounded-xl",
  success: "bg-success-subtle text-success-subtle-foreground rounded-xl",
} as const;

const BOX = "px-space-md py-space-sm text-body-md";

/** Draws the device's own push state, and the one press that changes it. */
export function PushBand() {
  const [state, setState] = useState<PushState | null>(null);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);

  useEffect(() => {
    let live = true;

    readPushState()
      .then((answer) => {
        if (live) setState(answer);
      })
      .catch(() => {});

    return () => {
      live = false;
    };
  }, []);

  /** Asks, subscribes and stores, naming whichever of the three stopped it. */
  async function turnOn() {
    // Checked, not merely awaited: with no worker there is nothing to
    // subscribe against, and `serviceWorker.ready` would wait for one forever.
    if (!(await registerPushWorker())) {
      setFailure(FAILED.worker);
      return;
    }

    const permission = await askPushPermission();
    if (permission !== "granted") {
      setState(permission === "denied" ? "blocked" : "off");
      return;
    }

    const key = await vapidKeyAction();
    if (!key) {
      setFailure(FAILED.key);
      return;
    }

    let subscription: PushSubscriptionBody | null = null;
    let refusal: string = FAILED.browser;

    try {
      subscription = await subscribeToPush(key);
    } catch (error) {
      // The only place the reason survives, and a DOMException name is what
      // tells a push service outage from a key the browser would not take.
      console.error("Push subscription refused", error);
      refusal = browserRefusal(error);
    }

    if (!subscription) {
      setFailure(refusal);
      return;
    }

    const refused = await savePushAction(subscription);
    if (refused) {
      setFailure(refused);
      return;
    }

    setState("on");
  }

  /** Drops the address at both ends, the browser's first so a failed call self-heals. */
  async function turnOff() {
    await dropPushSubscription();

    const refused = await removePushAction();
    if (refused) setFailure(refused);

    setState("off");
  }

  async function press() {
    setBusy(true);
    setFailure(null);

    try {
      await (state === "on" ? turnOff() : turnOn());
    } catch (error) {
      console.error("Push could not be turned on", error);
      setFailure(FAILED.browser);
    } finally {
      setBusy(false);
    }
  }

  // Nothing until the browser has answered, so the band never flashes the
  // wrong state on its way to the right one.
  if (!state) return null;

  const { line, press: label, tone } = BAND[state];

  return (
    <div className="gap-space-xs flex flex-col">
      <div className={`${CARD[tone]} ${BOX}`}>
        <div className={ROW}>
          <span>{line}</span>

          {label ? (
            <button type="button" className={PRESS} disabled={busy} onClick={press}>
              {busy ? "Working..." : label}
            </button>
          ) : null}
        </div>
      </div>

      {failure ? <FormNotice tone="error">{failure}</FormNotice> : null}
    </div>
  );
}

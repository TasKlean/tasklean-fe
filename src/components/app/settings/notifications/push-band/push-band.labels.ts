/**
 * What the band says in each state, what its press is called, and how loud it
 * is. Only a browser-level block is a warning: the rest are where a device
 * happens to stand, and a coral band for one of those reads as a fault.
 */

import type { PushState } from "@/lib/push/push.types";

/** How a state is painted: a quiet card, the warning tone, or the success one. */
export type BandTone = "quiet" | "warning" | "success";

export const BAND: Record<PushState, { line: string; press: string | null; tone: BandTone }> = {
  unsupported: {
    line: "This browser cannot show push notifications.",
    press: null,
    tone: "quiet",
  },
  "needs-install": {
    line: "Add TasKlean to your Home Screen to get push notifications on this device.",
    press: null,
    tone: "quiet",
  },
  off: {
    line: "Push notifications are off on this device.",
    press: "Turn on",
    tone: "quiet",
  },
  // There is no asking past this: the browser decided, and only its own
  // settings can undo it, so the line says where rather than offering a press.
  blocked: {
    line: "Push notifications are blocked for TasKlean in this browser. Allow them in your browser's site settings to switch them back on.",
    press: null,
    tone: "warning",
  },
  on: {
    line: "Push notifications are on for this device.",
    press: "Turn off",
    tone: "success",
  },
};

/**
 * Why a press failed, one line per cause. A single line for all of them was the
 * first try and it was useless: the three fail in different places and only one
 * of them is anything the reader can act on.
 */
export const FAILED = {
  // The worker never registered, so there is nothing to subscribe against.
  worker: "Push could not start on this device. Reload the page and try again.",
  // Ours: the key read was refused, so nothing was asked of the browser.
  key: "Push could not be set up right now. Please try again in a moment.",
  // The browser or its push service refused. The reason is logged, not shown:
  // a DOMException name is for us, not for whoever pressed the button.
  browser: "Your browser could not complete the push setup. Reload the page and try again.",
  // `AbortError` is the browser failing to reach its own push service, which
  // is Google's for every Chromium. Reloading cannot help, so it must not be
  // what the line says: the fix is a connection, or the browser's own settings.
  unreachable:
    "Your browser could not reach its notification service. Check your connection and your browser's notification settings, then try again.",
} as const;

/**
 * Picks the line for a refusal the browser itself raised.
 *
 * @returns The wording. Only `AbortError` is told apart, being the one whose
 * cause sits outside the page entirely and whose fix is not a reload.
 */
export function browserRefusal(error: unknown): string {
  return error instanceof DOMException && error.name === "AbortError"
    ? FAILED.unreachable
    : FAILED.browser;
}

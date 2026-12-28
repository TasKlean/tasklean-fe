/**
 * Whether to draw this device's push mark, and the cleanup where the stored
 * address has outlived the browser's own permission.
 *
 * Only the device in front of the reader can be checked, a browser knowing
 * about no other, and nothing else ever notices: the push service answers a
 * revoked address with a 410, which the sender acknowledges and drops.
 */

"use client";

import { useEffect, useSyncExternalStore } from "react";
import { removePushAction } from "@/app/(app)/actions/actions";
import { pushSupport } from "@/lib/push/support/support";

/**
 * Subscribes to nothing: a permission does not change while a page is open, and
 * one changed in another tab is read on the next document.
 */
function subscribe(): () => void {
  return () => undefined;
}

/**
 * Reads whether this browser has had push permission taken away.
 *
 * @returns Whether it has. The **permission** rather than the subscription: it
 * is synchronous and cannot fail, where a subscription read that threw would
 * look like push being off and drop a good address.
 */
function revokedHere(): boolean {
  if (pushSupport() !== null) return false;

  return Notification.permission !== "granted";
}

/** What the server draws, having no browser to ask. */
function neverRevoked(): boolean {
  return false;
}

/**
 * Reconciles the stored address against this browser's own permission.
 *
 * @param current Whether this row is the device the reader is on.
 * @param stored Whether the backend holds an address for it.
 * @returns Whether the mark is to be drawn.
 */
export function useStoredPush(current: boolean, stored: boolean): boolean {
  const revoked = useSyncExternalStore(subscribe, revokedHere, neverRevoked);
  const stale = current && stored && revoked;

  useEffect(() => {
    // Nothing revalidates: the mark is already gone, and the next render of the
    // page reads a backend that agrees.
    if (stale) removePushAction().catch(() => {});
  }, [stale]);

  return stored && !stale;
}

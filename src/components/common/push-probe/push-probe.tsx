/**
 * Registers the service worker and re-sends the push address this browser
 * already holds.
 *
 * It only ever re-sends, never subscribes: a granted permission with no
 * subscription is the state `readPushState` calls off, so creating one here
 * would overrule a reader who turned push off. It never asks for permission
 * either, which must come from a press.
 *
 * Renders nothing.
 */

"use client";

import { useEffect } from "react";
import { savePushAction } from "@/app/(app)/actions/actions";
import { currentPushSubscription, registerPushWorker } from "@/lib/push/subscribe/subscribe";

/**
 * Brings the stored address up to date, where this browser still holds one.
 */
async function syncPush(): Promise<void> {
  const registration = await registerPushWorker();
  if (!registration || Notification.permission !== "granted") return;

  const existing = await currentPushSubscription();
  if (existing) await savePushAction(existing);
}

/** Keeps this device reachable by push, once per document. */
export function PushProbe() {
  useEffect(() => {
    // No cleanup: storing an address is idempotent, so an answer landing after
    // an unmount has still done the one thing it was for.
    syncPush().catch(() => {});
  }, []);

  return null;
}

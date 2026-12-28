/**
 * The browser's half of push: register the worker, ask, subscribe, read and
 * drop. Nothing here talks to our API; a Server Action does that with what
 * these hand back.
 *
 * `askPushPermission` must be called from a press. Firefox rejects a request
 * made without one and Safari allows it only during a click, and a rejection
 * counts as a refusal the browser never asks past again.
 */

import { PUSH_MESSAGE } from "@/lib/push/message/message";
import type { PushState, PushSubscriptionBody } from "@/lib/push/push.types";
import { pushSupport } from "@/lib/push/support/support";

const WORKER_PATH = "/sw.js";

/**
 * Turns the backend's base64url key into the bytes `subscribe` wants.
 *
 * @returns The decoded key, over a plain `ArrayBuffer`: `BufferSource` admits
 * no shared one, which the bare `Uint8Array` type now allows. Exported for its
 * own test, a key decoded wrongly failing inside the browser saying nothing.
 */
export function applicationServerKey(base64url: string): Uint8Array<ArrayBuffer> {
  const padding = (4 - (base64url.length % 4)) % 4;
  const base64 = (base64url + "=".repeat(padding)).replace(/-/g, "+").replace(/_/g, "/");
  const raw = atob(base64);
  const bytes = new Uint8Array(raw.length);

  for (let index = 0; index < raw.length; index += 1) bytes[index] = raw.charCodeAt(index);

  return bytes;
}

/**
 * Flattens a browser subscription into what our endpoint takes.
 *
 * @returns The three values, or null where the browser gave an incomplete one.
 */
function toBody(subscription: PushSubscription): PushSubscriptionBody | null {
  const json = subscription.toJSON();
  const endpoint = json.endpoint;
  const p256dh = json.keys?.p256dh;
  const auth = json.keys?.auth;

  if (!endpoint || !p256dh || !auth) return null;

  return { endpoint, p256dh, auth };
}

/**
 * Registers the worker, which is what makes push possible at all.
 *
 * @returns The registration, or null where this browser cannot have one. It is
 * safe to call on every start: the browser replaces an identical registration
 * rather than adding a second.
 */
export async function registerPushWorker(): Promise<ServiceWorkerRegistration | null> {
  if (pushSupport() !== null) return null;

  try {
    return await navigator.serviceWorker.register(WORKER_PATH);
  } catch {
    return null;
  }
}

/**
 * Reads where push stands on this device.
 *
 * @returns `"on"` only when the reader has allowed it **and** an address
 * exists, since a permission with no subscription sends nothing.
 */
export async function readPushState(): Promise<PushState> {
  const unavailable = pushSupport();
  if (unavailable) return unavailable;

  if (Notification.permission === "denied") return "blocked";
  if (Notification.permission !== "granted") return "off";

  return (await currentPushSubscription()) ? "on" : "off";
}

/**
 * Reads the address this browser already holds, if any.
 *
 * @returns The subscription, or null where there is none or no worker yet.
 */
export async function currentPushSubscription(): Promise<PushSubscriptionBody | null> {
  if (pushSupport() !== null) return null;

  try {
    const registration = await navigator.serviceWorker.ready;
    const subscription = await registration.pushManager.getSubscription();

    return subscription ? toBody(subscription) : null;
  } catch {
    return null;
  }
}

/**
 * Raises the browser's own permission prompt.
 *
 * @returns What the reader answered. Call it from inside a press handler only.
 */
export async function askPushPermission(): Promise<NotificationPermission> {
  try {
    return await Notification.requestPermission();
  } catch {
    return "denied";
  }
}

/**
 * Subscribes this browser, or returns the address it already had.
 *
 * @returns The address, or null where the browser answered with an incomplete
 * one. `userVisibleOnly` is not optional: Chrome refuses a subscription without
 * it.
 * @throws Whatever the browser refused with, deliberately unswallowed: the
 * reason is the only thing that tells a push service outage from a malformed
 * key, and a caller with neither can only say "try again".
 */
export async function subscribeToPush(vapidKey: string): Promise<PushSubscriptionBody | null> {
  if (pushSupport() !== null) return null;

  const registration = await navigator.serviceWorker.ready;
  const existing = await registration.pushManager.getSubscription();
  if (existing) return toBody(existing);

  const subscription = await registration.pushManager.subscribe({
    userVisibleOnly: true,
    applicationServerKey: applicationServerKey(vapidKey),
  });

  return toBody(subscription);
}

/**
 * Drops this browser's own address, leaving the stored one to the caller.
 *
 * @returns Whether the browser had one to drop.
 */
export async function dropPushSubscription(): Promise<boolean> {
  if (pushSupport() !== null) return false;

  try {
    const registration = await navigator.serviceWorker.ready;
    const subscription = await registration.pushManager.getSubscription();

    return subscription ? await subscription.unsubscribe() : false;
  } catch {
    return false;
  }
}

/**
 * Listens for the worker saying it swallowed a push.
 *
 * @returns The function that stops listening. A named handler, not an inline
 * one, since `removeEventListener` matches on the reference.
 */
export function onPushSwallowed(run: () => void): () => void {
  if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) return () => undefined;

  const handler = (event: MessageEvent) => {
    if (event.data?.type === PUSH_MESSAGE) run();
  };

  navigator.serviceWorker.addEventListener("message", handler);

  return () => navigator.serviceWorker.removeEventListener("message", handler);
}

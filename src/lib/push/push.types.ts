/** The shapes the push endpoints deal in, on both sides of the session. */

/** Where push stands on the device the reader is holding. */
export type PushState =
  // No service worker, no PushManager, or a browser that cannot install.
  | "unsupported"
  // An iPhone or iPad in a Safari tab: push arrives only once installed.
  | "needs-install"
  // It could work; the reader has not allowed it, or has turned it off.
  | "off"
  // Refused in the browser's own settings, which we cannot ask past.
  | "blocked"
  | "on";

/** A browser's own subscription, flattened out of its nested `keys`. */
export type PushSubscriptionBody = {
  endpoint: string;
  p256dh: string;
  auth: string;
};

/** What `GET /api/push/vapid-key` answers with. */
export type VapidKey = {
  publicKey?: string;
};

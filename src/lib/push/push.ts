/**
 * The three push calls behind the session: the key a browser subscribes with,
 * and storing or dropping one device's address.
 *
 * The address is keyed by the device's **uid**, which is the server's own name
 * for the row, never the `X-Device-Id` this browser carries.
 */

import "server-only";
import { serverApi } from "@/lib/api/server/server";
import type { PushSubscriptionBody, VapidKey } from "@/lib/push/push.types";

/**
 * Reads the public key a browser needs before it can subscribe.
 *
 * @returns The key.
 * @throws TypeError if the response carries none, which is configuration being
 * wrong rather than a failure the backend reported.
 */
export async function getVapidKey(): Promise<string> {
  const answer = await serverApi<VapidKey>("/api/push/vapid-key");

  if (!answer?.publicKey) throw new TypeError("The push key response carried no key.");

  return answer.publicKey;
}

/**
 * Stores or replaces one device's push address.
 *
 * Repeating it changes nothing, which is what lets the app send the address on
 * every start rather than remembering whether it already has.
 */
export async function savePushSubscription(
  deviceUid: string,
  subscription: PushSubscriptionBody,
): Promise<void> {
  await serverApi<void>(`/api/devices/${encodeURIComponent(deviceUid)}/push-subscription`, {
    method: "PUT",
    body: {
      endpoint: subscription.endpoint,
      keys: { p256dh: subscription.p256dh, auth: subscription.auth },
    },
  });
}

/**
 * Turns push off for one device by dropping its stored address.
 *
 * Succeeds whether or not one was stored: the caller asked for push to be off.
 */
export async function removePushSubscription(deviceUid: string): Promise<void> {
  await serverApi<void>(`/api/devices/${encodeURIComponent(deviceUid)}/push-subscription`, {
    method: "DELETE",
  });
}

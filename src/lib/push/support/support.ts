/**
 * What the browser in front of us can do about push, before any permission is
 * asked for.
 *
 * iOS is the reason this is not one boolean: Safari exposes no `PushManager`
 * in an ordinary tab, so "cannot" and "not yet installed" look identical from
 * a feature test alone.
 */

import type { PushState } from "@/lib/push/push.types";

/** iOS Safari's own flag, which no other browser defines. */
type IosNavigator = Navigator & { standalone?: boolean };

/**
 * Reports whether push could work here, and why not where it could not.
 *
 * @returns `"unsupported"`, `"needs-install"`, or null where push is available
 * and the answer then depends on the permission, which only the caller knows.
 */
export function pushSupport(): Extract<PushState, "unsupported" | "needs-install"> | null {
  if (typeof window === "undefined") return "unsupported";

  const ready = "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;

  if (ready) return null;

  // Not user-agent sniffing: `standalone` exists only on iOS, and `false` there
  // means a Safari tab, where push arrives only once the app is on the home
  // screen. Anywhere else the property is absent and this is simply a no.
  return (navigator as IosNavigator).standalone === false ? "needs-install" : "unsupported";
}

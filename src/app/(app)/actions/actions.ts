/**
 * The Server Actions behind the signed-in shell. Logout is here rather than
 * with a route because the header owns it, and the header spans every page, and
 * the theme check, the bell's own four and push's three are here for the same
 * reason: every one of them is asked for by something the shell carries.
 */

"use server";

import { redirect } from "next/navigation";
import { deviceHeaders } from "@/lib/auth/device/device";
import { clearSession, getSession } from "@/lib/auth/session/session";
import { revokeSession } from "@/lib/auth/tokens/logout/logout";
import type { Theme } from "@/lib/preferences/preferences.types";
import {
  getMyNotifications,
  getMySummary,
  markAllNotificationsRead,
  markNotificationRead,
} from "@/lib/notifications/notifications";
import type {
  NotificationPageRequest,
  NotificationPageResult,
  NotificationReadResult,
  NotificationSummary,
} from "@/lib/notifications/notifications.types";
import { getPreferences, savePreferences } from "@/lib/preferences/preferences";
import { readTimeZone, writeTimeZone } from "@/lib/time/zone/zone-cookie";
import { readTheme, writeTheme } from "@/lib/preferences/theme-cookie/theme-cookie";
import { actionFailureMessage } from "@/lib/api/action-failure/action-failure";
import { pageFailureMessage } from "@/lib/api/page-failure/page-failure";
import { parseNotificationPage } from "@/lib/validation/forms/notification-page.schema/notification-page.schema";
import { parsePushSubscription } from "@/lib/validation/forms/push-subscription.schema/push-subscription.schema";
import { listMyDevices } from "@/lib/devices/devices";
import { getVapidKey, removePushSubscription, savePushSubscription } from "@/lib/push/push";
import { pushRefusalMessage } from "@/lib/push/refusals/refusals";

/** What a settings read found that this browser does not already agree with. */
export type SettingsSync = {
  theme: Theme | null;
  zone: string | null;
};

// Each half is null where the cookie already agrees, so the probe repaints and
// refreshes only when something actually moved.
const NOTHING_MOVED: SettingsSync = { theme: null, zone: null };

/** Ends the session and returns the visitor to the public site. */
export async function logoutAction(): Promise<void> {
  const session = await getSession();

  if (session) {
    // Best effort: a refused revoke must not strand someone in a session they
    // already asked to leave, and the cookie below is what the browser obeys.
    await revokeSession(session.refreshToken, await deviceHeaders()).catch(() => {});
  }

  await clearSession();
  // The marker is for the other tabs, not this one: the home page posts it to
  // them, and only once the cookie above is actually gone.
  redirect("/?signedOut=1");
}

/**
 * Corrects this browser's cached theme, and keeps the account's zone current.
 *
 * One read serves both. The API is the authority and the cookie is a cache, so
 * a scheme chosen on another device has to arrive somehow. This runs after the page is painted
 * rather than in front of it, which is why it answers with the theme instead of
 * relying on a re-render: `data-theme` sits on <html>, which no re-render of a
 * route below it can touch.
 *
 * @returns The saved theme where it differs from what this browser was painted
 * with, and null where they agree or the read failed. A failure keeps the cached
 * colour: it must cost a correction, never the page.
 */
export async function syncSettingsAction(browserZone?: string): Promise<SettingsSync> {
  const session = await getSession();
  if (!session) return NOTHING_MOVED;

  try {
    const saved = await getPreferences();

    // Only for an account that never pinned one, and only when it has moved:
    // the sender needs a real zone, and the flag is what says it was chosen.
    if (browserZone && !saved.tzDeviceFixed && saved.timeZone !== browserZone) {
      // The whole document, theme and locale being required: a PUT of the zone
      // alone is refused rather than quietly clearing them.
      await savePreferences({ ...saved, timeZone: browserZone });
    }

    // What dates are drawn in: the zone they pinned, or this browser's, which
    // the PUT above has just told the account about.
    const wanted = saved.tzDeviceFixed ? saved.timeZone : browserZone;
    const zone = wanted && wanted !== (await readTimeZone()) ? wanted : null;
    if (zone) await writeTimeZone(zone);

    const theme = saved.theme === (await readTheme()) ? null : saved.theme;
    if (theme) await writeTheme(theme);

    return { theme, zone };
  } catch {
    return NOTHING_MOVED;
  }
}

/**
 * Reads the badge, for the timer the bell runs.
 *
 * @returns The summary, or null where it could not be read: the badge is chrome
 * and this endpoint has a limit of its own, so a refusal must cost the count
 * rather than interrupt whatever the reader is doing.
 */
export async function notificationSummaryAction(): Promise<NotificationSummary | null> {
  const session = await getSession();
  if (!session) return null;

  try {
    return await getMySummary();
  } catch {
    return null;
  }
}

/**
 * Reads the page after the cursor the panel holds.
 *
 * @param fields The cursor and the filter it was issued under, both from the
 * browser and so both parsed here.
 */
export async function notificationPageAction(
  fields: NotificationPageRequest,
): Promise<NotificationPageResult> {
  const parsed = parseNotificationPage(fields);
  if (!parsed.ok) {
    return { ok: false, message: "We could not load more notifications. Reload the page." };
  }

  try {
    return { ok: true, page: await getMyNotifications(parsed.values) };
  } catch (error) {
    return { ok: false, message: pageFailureMessage(error, "notifications") };
  }
}

/**
 * Marks one notification read.
 *
 * Nothing is revalidated: the panel holds its pages in its own memory, so a
 * re-render would throw away everything the reader has scrolled to.
 *
 * @param uid The notification, which the backend scopes to the caller.
 */
export async function markNotificationReadAction(uid: string): Promise<NotificationReadResult> {
  try {
    await markNotificationRead(uid);
    return { ok: true };
  } catch (error) {
    return { ok: false, message: actionFailureMessage(error) };
  }
}

/** Marks every unread notification read, which is what clears the badge. */
export async function markAllNotificationsReadAction(): Promise<NotificationReadResult> {
  try {
    await markAllNotificationsRead();
    return { ok: true };
  } catch (error) {
    return { ok: false, message: actionFailureMessage(error) };
  }
}

/**
 * Reads the public key this browser needs before it can subscribe.
 *
 * @returns The key, or null where it could not be read, which leaves the press
 * reporting that push could not be turned on rather than a key-shaped error.
 */
export async function vapidKeyAction(): Promise<string | null> {
  const session = await getSession();
  if (!session) return null;

  try {
    return await getVapidKey();
  } catch {
    return null;
  }
}

/**
 * Finds this browser's own device row.
 *
 * @returns Its uid, or null. The uid is the server's own name for the row and
 * is not the `X-Device-Id` we hold, so it can only come from the list, which
 * marks exactly one row as the caller's current device.
 */
async function currentDeviceUid(): Promise<string | null> {
  const devices = await listMyDevices();

  return devices.find((device) => device.currentDevice === true)?.uid ?? null;
}

/**
 * Stores this browser's push address against this device.
 *
 * Sent on every start rather than when something is known to have changed: the
 * endpoint is idempotent, and the alternative is remembering in the browser
 * what the server holds, which cannot see a subscription the browser rotated.
 *
 * @param fields The address, from the browser and so parsed here.
 * @returns The refusal, or null where it was stored.
 */
export async function savePushAction(fields: unknown): Promise<string | null> {
  const session = await getSession();
  if (!session) return null;

  const parsed = parsePushSubscription(fields);
  if (!parsed.ok) return "That push address could not be read.";

  try {
    const deviceUid = await currentDeviceUid();
    if (!deviceUid) return "This browser is not one of your devices yet.";

    await savePushSubscription(deviceUid, parsed.values);
    return null;
  } catch (error) {
    return pushRefusalMessage(error) ?? actionFailureMessage(error);
  }
}

/**
 * Drops this browser's stored push address.
 *
 * @returns The refusal, or null. It succeeds whether or not one was stored,
 * the reader having asked for push to be off either way.
 */
export async function removePushAction(): Promise<string | null> {
  const session = await getSession();
  if (!session) return null;

  try {
    const deviceUid = await currentDeviceUid();
    if (!deviceUid) return null;

    await removePushSubscription(deviceUid);
    return null;
  } catch (error) {
    return pushRefusalMessage(error) ?? actionFailureMessage(error);
  }
}

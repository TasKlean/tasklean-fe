/**
 * The Server Actions behind the signed-in shell. Logout is here rather than
 * with a route because the header owns it, and the header spans every page, and
 * the theme check and the bell's own four are here for the same reason.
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
import { getPreferences } from "@/lib/preferences/preferences";
import { readTheme, writeTheme } from "@/lib/preferences/theme-cookie/theme-cookie";
import { actionFailureMessage } from "@/lib/api/action-failure/action-failure";
import { pageFailureMessage } from "@/lib/api/page-failure/page-failure";
import { parseNotificationPage } from "@/lib/validation/forms/notification-page.schema/notification-page.schema";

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
 * Checks the cached theme against the account's own and corrects the cache.
 *
 * The API is the authority and the cookie is a cache, so a scheme chosen on
 * another device has to arrive somehow. This runs after the page is painted
 * rather than in front of it, which is why it answers with the theme instead of
 * relying on a re-render: `data-theme` sits on <html>, which no re-render of a
 * route below it can touch.
 *
 * @returns The saved theme where it differs from what this browser was painted
 * with, and null where they agree or the read failed. A failure keeps the cached
 * colour: it must cost a correction, never the page.
 */
export async function syncThemeAction(): Promise<Theme | null> {
  const session = await getSession();
  if (!session) return null;

  try {
    const { theme } = await getPreferences();
    if (theme === (await readTheme())) return null;

    await writeTheme(theme);
    return theme;
  } catch {
    return null;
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

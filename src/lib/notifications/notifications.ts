/**
 * The caller's own in-app notifications: the badge, the list, and marking them
 * read. Every endpoint resolves the subject from the token and takes no user
 * identifier, so nothing here names a person. Not memoised: a list that differs
 * per caller must never share a cache.
 */

import "server-only";

import { serverApi } from "@/lib/api/server/server";
import type {
  NotificationPage,
  NotificationPageResponse,
  NotificationQuery,
  NotificationResponse,
  NotificationSummary,
  NotificationSummaryResponse,
} from "@/lib/notifications/notifications.types";

const PATH = "/api/notifications";

/** What a page holds when the caller asks for no size, matching the backend. */
export const NOTIFICATION_PAGE_SIZE = 20;

/**
 * Reads one page of the caller's notifications, newest first.
 *
 * @param query The filter and the position to resume from. A cursor belongs to
 * the filter it was issued under, so changing `unreadOnly` means dropping it.
 * @returns The page, with absent fields read as an empty one rather than as a
 * broken contract.
 * @throws SessionExpiredError when the session is gone or refused.
 * @throws ApiError for every other failure, a refused cursor included.
 */
export async function getMyNotifications(query: NotificationQuery = {}): Promise<NotificationPage> {
  const page = await serverApi<NotificationPageResponse>(PATH, {
    query: {
      cursor: query.cursor,
      // Left off rather than sent false: the endpoint reads an absent flag as
      // the whole list, which is what the panel asks for by default.
      unreadOnly: query.unreadOnly ? true : undefined,
      limit: query.limit ?? NOTIFICATION_PAGE_SIZE,
    },
  });

  return {
    items: page.items ?? [],
    nextCursor: page.nextCursor ?? null,
    unread: page.unread ?? 0,
  };
}

/**
 * Reads the badge: how many are unread, and when the newest arrived.
 *
 * @returns The summary. `settingsUrl` is dropped, being an absolute URL into a
 * path we already own.
 * @throws SessionExpiredError when the session is gone, ApiError otherwise,
 * including the 429 this endpoint's own limit answers with.
 */
export async function getMySummary(): Promise<NotificationSummary> {
  const summary = await serverApi<NotificationSummaryResponse>(`${PATH}/summary`);

  return {
    unread: summary.unread ?? 0,
    newestAt: summary.newestAt ?? null,
  };
}

/**
 * Marks one notification as read.
 *
 * @param uid The notification, which the backend scopes to the caller.
 * @returns The updated notification. It carries no fresh unread count, so a
 * caller showing the badge decrements its own.
 * @throws ApiError 404 when the caller has no notification with that uid, which
 * is also what somebody else's answers with.
 */
export async function markNotificationRead(uid: string): Promise<NotificationResponse> {
  return serverApi<NotificationResponse>(`${PATH}/${encodeURIComponent(uid)}/read`, {
    method: "PATCH",
  });
}

/**
 * Marks every unread notification as read.
 *
 * @returns How many were marked, which is the backend's whole answer: there are
 * no rows to re-read and the badge is zero either way.
 * @throws SessionExpiredError when the session is gone, ApiError otherwise.
 */
export async function markAllNotificationsRead(): Promise<number> {
  return (await serverApi<number>(`${PATH}/read-all`, { method: "POST" })) ?? 0;
}

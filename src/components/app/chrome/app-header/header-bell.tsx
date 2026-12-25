/**
 * The bell, once its count has landed. It sits here rather than in the header
 * itself so it suspends on its own read and the rest of the chrome paints
 * without waiting on it.
 */

import { NotificationBell } from "@/components/app/chrome/notification-bell/notification-bell";
import type { NotificationSummary } from "@/lib/notifications/notifications.types";

type HeaderBellProps = {
  summary: Promise<NotificationSummary>;
  // Read from the cookie on the server and handed down, so the rows and the
  // server agree about what day a notification arrived on.
  timeZone: string;
};

/**
 * Renders the bell with the count the server read.
 *
 * @param summary The read, still in flight. Awaiting it here rather than in the
 * layout is what lets the page below start its own reads at the same time.
 */
export async function HeaderBell({ summary, timeZone }: Readonly<HeaderBellProps>) {
  const { unread } = await summary;

  return <NotificationBell initialUnread={unread} timeZone={timeZone} />;
}

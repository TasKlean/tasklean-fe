/**
 * Where one notification leads. The row goes to the thing it is about, never to
 * the settings screen the backend's own `settingsUrl` points at: somebody
 * reading "you were assigned Bins" wants Bins, not the switch that silences it.
 *
 * No `server-only`: the panel builds these in the browser.
 */

import { leavesGroupUnreachable } from "@/lib/notifications/catalog/catalog";
import type { NotificationResponse } from "@/lib/notifications/notifications.types";

// An account notice is about one screen of the account's own settings. The rest
// are about something that happened before there was a session to land in.
const ACCOUNT_DESTINATIONS: Readonly<Record<string, string>> = {
  NEW_DEVICE_SIGN_IN: "/app/settings/devices",
  PASSWORD_CHANGED: "/app/settings/password",
  PASSWORD_SET: "/app/settings/password",
  TWO_FACTOR_ENABLED: "/app/settings/two-factor",
  TWO_FACTOR_DISABLED: "/app/settings/two-factor",
  RECOVERY_CODES_REGENERATED: "/app/settings/two-factor",
  RECOVERY_CODE_USED: "/app/settings/two-factor",
  GOOGLE_LINKED: "/app/settings/connected-accounts",
  GOOGLE_UNLINKED: "/app/settings/connected-accounts",
};

/** Builds the path to one group's board, encoding a uid that came off the wire. */
function boardPath(groupUid: string): string {
  return `/app/groups/${encodeURIComponent(groupUid)}`;
}

/**
 * Where pressing this notification should go.
 *
 * @param notification The row as the backend sent it.
 * @returns The path, or null where there is nowhere to send the reader: the two
 * events that end their access to the group, and the notices about an account
 * that had no session yet. Such a row is not a link, and Mark all read is how
 * it is cleared.
 */
export function notificationHref(notification: NotificationResponse): string | null {
  const event = notification.event;
  if (!event) return null;

  const context = notification.context ?? {};

  // Checked before the group: the group is still named on a row that says it
  // was deleted, and following that name is a 403 bounce.
  if (leavesGroupUnreachable(event)) return null;

  if (context.groupUid) {
    // The panel is a link somebody can send, so a task opens straight into it.
    return context.taskUid
      ? `${boardPath(context.groupUid)}?task=${encodeURIComponent(context.taskUid)}`
      : boardPath(context.groupUid);
  }

  return ACCOUNT_DESTINATIONS[event] ?? null;
}

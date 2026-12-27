/**
 * One notification, read. A mark saying which half of the catalog it came from,
 * the sentence, and how long ago it arrived.
 *
 * Whether it has been read is the row itself: an unread one is tinted and its
 * sentence comes forward, where a read one is flat and recedes. The whole row
 * is the press where there is somewhere to go, which also marks it read. A row
 * with nowhere to send the reader is not a link: the two events that end their
 * access to a group, and the notices about an account that had no session yet.
 * Mark all read is how those are cleared.
 */

"use client";

import { House, UserRound } from "lucide-react";
import Link from "next/link";
import {
  LINE_READ,
  LINE_UNREAD,
  ROW,
  ROW_LINK,
  ROW_PRESSABLE,
  SCOPE_BLANK,
  SCOPE_MARK,
} from "@/components/app/chrome/notification-bell/notification-bell.styles";
import { NotificationLine } from "@/components/app/chrome/notification-bell/notification-line";
import { rowFill } from "@/components/app/chrome/notification-bell/row-fill";
import { RowMenu } from "@/components/app/chrome/notification-bell/row-menu";
import { notificationScope } from "@/lib/notifications/catalog/catalog";
import { notificationLine } from "@/lib/notifications/labels/labels";
import { notificationHref } from "@/lib/notifications/links/links";
import type { NotificationResponse } from "@/lib/notifications/notifications.types";
import { parseApiDateOrNull } from "@/lib/time/api-date/api-date";
import { sinceLabel } from "@/lib/time/since/since";

type NotificationRowProps = {
  notification: NotificationResponse;
  // Measured against one instant taken when the panel opened, so every row in a
  // page agrees with the others.
  now: Date;
  timeZone: string;
  onRead: (uid: string) => void;
  // Closes the panel, so a link in the row's own menu does not leave it hanging
  // over the screen it just opened.
  onLeave: () => void;
};

// A household reads as a house and the account as its owner, which is the
// distinction a reader is making rather than the one the backend files under.
const MARKS = { group: House, account: UserRound } as const;

const SCOPE_WORDS = { group: "About a group", account: "About your account" } as const;

/** Renders one notification. */
export function NotificationRow({
  notification,
  now,
  timeZone,
  onRead,
  onLeave,
}: Readonly<NotificationRowProps>) {
  const tokens = notificationLine(notification);
  const href = notificationHref(notification);
  const unread = notification.isRead !== true;
  const at = parseApiDateOrNull(notification.dateCreated);
  const ago = at ? sinceLabel(at, now, timeZone) : null;
  const scope = notificationScope(notification.event ?? "");
  const Mark = scope ? MARKS[scope] : null;

  return (
    <li className={`${ROW} ${rowFill(unread, Boolean(href))} ${href ? ROW_PRESSABLE : ""}`}>
      {/* The mark is decoration: the words beside it are what is read out. */}
      {Mark ? <Mark className={SCOPE_MARK} aria-hidden /> : <span className={SCOPE_BLANK} />}
      {unread ? <span className="sr-only">Unread.</span> : null}
      {scope ? <span className="sr-only">{SCOPE_WORDS[scope]}.</span> : null}

      <div className="min-w-0 flex-1">
        <p className={unread ? LINE_UNREAD : LINE_READ}>
          {href ? (
            <Link
              href={href}
              className={ROW_LINK}
              onClick={() => {
                if (notification.uid) onRead(notification.uid);
              }}
            >
              <NotificationLine tokens={tokens} />
            </Link>
          ) : (
            <NotificationLine tokens={tokens} />
          )}
        </p>

        {ago ? <p className="text-label-sm text-muted-foreground/80 mt-0.5">{ago}</p> : null}
      </div>

      <RowMenu notification={notification} unread={unread} onRead={onRead} onLeave={onLeave} />
    </li>
  );
}

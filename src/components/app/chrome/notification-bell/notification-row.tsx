/**
 * One notification, read. The sentence, how long ago it arrived, and a dot
 * while it is unread.
 *
 * The whole row is the press where there is somewhere to go, which also marks
 * it read. A row with nowhere to send the reader is not a link: the two events
 * that end their access to a group, and the notices about an account that had
 * no session yet. Mark all read is how those are cleared.
 */

"use client";

import Link from "next/link";
import {
  READ_DOT,
  ROW,
  ROW_LINK,
  ROW_PRESSABLE,
  UNREAD_DOT,
} from "@/components/app/chrome/notification-bell/notification-bell.styles";
import { NotificationLine } from "@/components/app/chrome/notification-bell/notification-line";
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
};

/** Renders one notification. */
export function NotificationRow({
  notification,
  now,
  timeZone,
  onRead,
}: Readonly<NotificationRowProps>) {
  const tokens = notificationLine(notification);
  const href = notificationHref(notification);
  const unread = notification.isRead !== true;
  const at = parseApiDateOrNull(notification.dateCreated);
  const ago = at ? sinceLabel(at, now, timeZone) : null;

  return (
    <li className={`${ROW} ${href ? ROW_PRESSABLE : ""}`}>
      {/* The dot is decoration: the word beside it is what is read out. */}
      <span className={unread ? UNREAD_DOT : READ_DOT} aria-hidden />
      {unread ? <span className="sr-only">Unread.</span> : null}

      <div className="min-w-0 flex-1">
        <p className="text-body-sm text-muted-foreground">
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
    </li>
  );
}

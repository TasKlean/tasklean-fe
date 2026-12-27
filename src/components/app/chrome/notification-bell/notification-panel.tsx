/**
 * The bell's list: a page of notifications at a time behind a Load more press,
 * exactly as a trail does it, with the filter and Mark all read above them.
 *
 * The pages live here rather than in the URL, so nothing the reader presses
 * throws away what they have scrolled to, and no action revalidates. The first
 * page arrives as a prop, like a trail's, so nothing here fetches on mount.
 */

"use client";

import { Settings } from "lucide-react";
import Link from "next/link";
import type { Dispatch, SetStateAction } from "react";
import { useState } from "react";
import {
  markAllNotificationsReadAction,
  markNotificationReadAction,
  notificationPageAction,
} from "@/app/(app)/actions/actions";
import {
  ICON_PRESS,
  QUIET_PRESS,
  SCROLLER,
  SEGMENT,
  SEGMENT_OFF,
  SEGMENT_ON,
  UNDERLINE,
} from "@/components/app/chrome/notification-bell/notification-bell.styles";
import { NotificationRow } from "@/components/app/chrome/notification-bell/notification-row";
import { FormNotice } from "@/components/common/form-notice";
import { ACCOUNT_SETTINGS_PATH } from "@/lib/notifications/links/links";
import type {
  NotificationPage,
  NotificationResponse,
} from "@/lib/notifications/notifications.types";

type NotificationPanelProps = {
  // The page the press that opened this already read, which is where the cursor
  // starts.
  first: NotificationPage;
  timeZone: string;
  // A setter rather than a plain callback, because marking one read has to
  // take one off whatever the badge holds: the rows on screen are a page of
  // the list, so counting the unread among them would put a reader with fifty
  // unread and twenty loaded down to nineteen.
  onUnread: Dispatch<SetStateAction<number>>;
  // Closes the panel, so a link inside it does not stay open over the screen it
  // just opened: the bell lives in the header and survives the navigation.
  onLeave: () => void;
};

/** Renders the list the bell opens. */
export function NotificationPanel({
  first,
  timeZone,
  onUnread,
  onLeave,
}: Readonly<NotificationPanelProps>) {
  // One instant for the whole panel, so the rows of one page agree about how
  // long ago things happened.
  const [now] = useState(() => new Date());
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [items, setItems] = useState<NotificationResponse[]>(first.items);
  const [cursor, setCursor] = useState<string | null>(first.nextCursor);
  const [loading, setLoading] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);

  /** Reads a page and either appends it or replaces what is on screen. */
  async function load(from: string | null, filter: boolean, append: boolean) {
    setLoading(true);
    setFailure(null);

    const result = await notificationPageAction({ cursor: from, unreadOnly: filter });
    setLoading(false);

    if (!result.ok) {
      setFailure(result.message);
      return;
    }

    setItems((held) => (append ? [...held, ...result.page.items] : result.page.items));
    setCursor(result.page.nextCursor);
    onUnread(result.page.unread);
  }

  /** Switches the filter, which retires the cursor the old one was issued under. */
  function pick(filter: boolean) {
    if (filter === unreadOnly) return;
    setUnreadOnly(filter);
    void load(null, filter, false);
  }

  /** Marks one read where it is pressed, and puts it back if the write fails. */
  async function readOne(uid: string) {
    const before = items;
    if (before.find((item) => item.uid === uid)?.isRead === true) return;

    setItems((held) => held.map((item) => (item.uid === uid ? { ...item, isRead: true } : item)));
    onUnread((held) => Math.max(0, held - 1));

    const result = await markNotificationReadAction(uid);
    if (!result.ok) {
      setItems(before);
      onUnread((held) => held + 1);
      setFailure(result.message);
    }
  }

  /** Clears the badge, which is one statement at the backend. */
  async function readAll() {
    const before = items;
    setItems((held) => held.map((item) => ({ ...item, isRead: true })));
    onUnread(0);

    const result = await markAllNotificationsReadAction();
    if (result.ok) {
      // A filtered list is empty by definition now, so it is re-read rather
      // than left showing rows that no longer match it.
      if (unreadOnly) void load(null, true, false);
      return;
    }

    setItems(before);
    setFailure(result.message);
  }

  const anyUnread = items.some((item) => item.isRead !== true);

  return (
    <div>
      <div className="gap-space-sm px-space-md pt-space-sm flex items-center justify-between">
        <h2 className="text-label-lg text-foreground">Notifications</h2>

        <div className="gap-space-xs flex items-center">
          <button
            type="button"
            className={`${QUIET_PRESS} ${UNDERLINE}`}
            onClick={() => void readAll()}
            disabled={!anyUnread || loading}
          >
            Mark all read
          </button>

          <Link
            href={ACCOUNT_SETTINGS_PATH}
            className={ICON_PRESS}
            aria-label="Account notification settings"
            onClick={onLeave}
          >
            <Settings className="size-4" aria-hidden />
          </Link>
        </div>
      </div>

      <div className="px-space-md pt-space-xs pb-space-sm flex gap-1">
        <button
          type="button"
          className={`${SEGMENT} ${unreadOnly ? SEGMENT_OFF : SEGMENT_ON}`}
          aria-pressed={!unreadOnly}
          onClick={() => pick(false)}
        >
          All
        </button>
        <button
          type="button"
          className={`${SEGMENT} ${unreadOnly ? SEGMENT_ON : SEGMENT_OFF}`}
          aria-pressed={unreadOnly}
          onClick={() => pick(true)}
        >
          Unread
        </button>
      </div>

      {failure ? (
        <div className="px-space-md pb-space-sm">
          <FormNotice tone="error">{failure}</FormNotice>
        </div>
      ) : null}

      <div className={SCROLLER}>
        {items.length === 0 && !loading ? (
          <p className="text-body-md text-muted-foreground px-space-md py-space-lg text-center">
            {unreadOnly ? "Nothing unread." : "Nothing yet."}
          </p>
        ) : (
          <ul>
            {items.map((item) => (
              <NotificationRow
                key={item.uid}
                notification={item}
                now={now}
                timeZone={timeZone}
                onRead={(uid) => void readOne(uid)}
                onLeave={onLeave}
              />
            ))}
          </ul>
        )}

        {cursor ? (
          <div className="px-space-md py-space-sm border-border/60 border-t">
            <button
              type="button"
              className={`${QUIET_PRESS} w-full justify-center`}
              onClick={() => void load(cursor, unreadOnly, true)}
              disabled={loading}
            >
              {loading ? "Loading" : "Load more"}
            </button>
          </div>
        ) : null}
      </div>
    </div>
  );
}

/**
 * The three dots at the head of one notification: where else it leads, and the
 * one thing a reader can do to it without leaving the panel.
 *
 * The panel is `fixed` and measured on each open, because the list it sits in
 * scrolls and would clip an absolute one at its own edge. That is also why it
 * closes on a scroll rather than following it: a fixed box has no way to stay
 * with the row it belongs to.
 */

"use client";

import { Bell, Check, EllipsisVertical, House } from "lucide-react";
import Link from "next/link";
import { useEffect, useId, useState } from "react";
import {
  MENU_ICON,
  MENU_ROW,
  ROW_MENU_PANEL,
  ROW_MENU_PRESS,
} from "@/components/app/chrome/notification-bell/notification-bell.styles";
import { useDisclosure } from "@/hooks/use-disclosure/use-disclosure";
import { notificationGroupHref, notificationSettingsHref } from "@/lib/notifications/links/links";
import type { NotificationResponse } from "@/lib/notifications/notifications.types";

type RowMenuProps = {
  notification: NotificationResponse;
  unread: boolean;
  onRead: (uid: string) => void;
  // Closes the panel this menu is inside, so a link does not leave it hanging
  // over the screen it just opened.
  onLeave: () => void;
};

// Where the panel is pinned, measured against the viewport since it is fixed.
// `above` names which edge `y` is: the panel's top, or its bottom.
type Corner = { y: number; right: number; above: boolean };

// Enough for the panel's own height, below which it is hung above the press
// instead. Measured against the viewport, the panel being fixed.
const ROOM_BELOW = 160;

/** Renders the row's menu and whatever it is holding. */
export function RowMenu({ notification, unread, onRead, onLeave }: Readonly<RowMenuProps>) {
  const [corner, setCorner] = useState<Corner | null>(null);
  const { open, toggle, close, root, trigger } = useDisclosure();
  const menuId = useId();

  useEffect(() => {
    if (!open) return;

    // A fixed panel cannot follow the list, so it leaves rather than drifting
    // away from the row it belongs to. Captured, the scroll being the list's.
    const onScroll = () => close();

    document.addEventListener("scroll", onScroll, true);
    return () => document.removeEventListener("scroll", onScroll, true);
  }, [open, close]);

  /** Opens or closes, measuring where the panel goes on the way in. */
  function press() {
    if (!open) {
      const box = trigger.current?.getBoundingClientRect();

      if (box) {
        const above = window.innerHeight - box.bottom < ROOM_BELOW;

        setCorner({
          y: above ? window.innerHeight - box.top + 4 : box.bottom + 4,
          right: window.innerWidth - box.right,
          above,
        });
      }
    }

    toggle();
  }

  /** Marks this one read and shuts the menu, the press having done its work. */
  function read() {
    if (notification.uid) onRead(notification.uid);
    close();
  }

  const group = notificationGroupHref(notification);
  // Only where it points somewhere the heading's own icon does not: for a row
  // with no group left, the two would be one destination under two names.
  const settings = group ? notificationSettingsHref(notification) : null;
  const named = notification.context?.groupName ?? "this group";

  // A row that is read and leads nowhere has nothing to offer, and a dead
  // control saying so is worse than no control.
  if (!group && !settings && !unread) return null;

  return (
    <div ref={root}>
      <button
        ref={trigger}
        type="button"
        className={ROW_MENU_PRESS}
        aria-expanded={open}
        aria-haspopup="true"
        aria-controls={open ? menuId : undefined}
        aria-label="More for this notification"
        onClick={press}
      >
        <EllipsisVertical className="size-4" aria-hidden />
      </button>

      {open && corner ? (
        <div
          id={menuId}
          className={ROW_MENU_PANEL}
          style={{
            top: corner.above ? undefined : corner.y,
            bottom: corner.above ? corner.y : undefined,
            right: corner.right,
          }}
        >
          {group ? (
            <Link href={group} className={MENU_ROW} aria-label={`Open ${named}`} onClick={onLeave}>
              <House className={MENU_ICON} aria-hidden />
              Open the group
            </Link>
          ) : null}

          {unread ? (
            <button type="button" className={MENU_ROW} onClick={read}>
              <Check className={MENU_ICON} aria-hidden />
              Mark as read
            </button>
          ) : null}

          {settings ? (
            <Link
              href={settings}
              className={MENU_ROW}
              aria-label={`Notification settings for ${named}`}
              onClick={onLeave}
            >
              <Bell className={MENU_ICON} aria-hidden />
              Notification settings
            </Link>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

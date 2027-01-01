/**
 * The bell beside the account avatar: the unread count, and the panel it opens.
 *
 * A disclosure rather than a listbox, as the account menu is, because the panel
 * holds links. The press is what reads the first page, so nothing fetches on
 * mount and the header costs one aggregate read rather than a page of rows. The
 * count is polled because nothing pushes it yet, and the timer does nothing
 * while the tab is hidden: a backgrounded tab must not spend the limit.
 */

"use client";

import { Bell } from "lucide-react";
import type { CSSProperties } from "react";
import { useEffect, useId, useRef, useState } from "react";
import { notificationPageAction, notificationSummaryAction } from "@/app/(app)/actions/actions";
import { onPushSwallowed } from "@/lib/push/subscribe/subscribe";
import {
  BADGE,
  CARET,
  PANEL,
  TRIGGER,
} from "@/components/app/chrome/notification-bell/notification-bell.styles";
import { NotificationPanel } from "@/components/app/chrome/notification-bell/notification-panel";
import { PanelSkeleton } from "@/components/app/chrome/notification-bell/panel-skeleton";
import { FormNotice } from "@/components/common/form-notice";
import { useDisclosure } from "@/hooks/use-disclosure/use-disclosure";
import type { NotificationPage } from "@/lib/notifications/notifications.types";

// React's own CSSProperties has no room for a custom property.
type PanelStyle = CSSProperties & { "--panel-top": string };

type NotificationBellProps = {
  // What the server drew the badge with, so the first paint is already right.
  initialUnread: number;
  timeZone: string;
};

// A minute. Well inside the endpoint's 30 a minute even with several tabs open,
// and a badge at most that stale.
const POLL_MS = 60_000;

// Past this the circle would grow wider than the bell it sits on.
const MOST_SHOWN = 99;

/** Renders the bell and whatever it is holding. */
export function NotificationBell({ initialUnread, timeZone }: Readonly<NotificationBellProps>) {
  const [unread, setUnread] = useState(initialUnread);
  const [page, setPage] = useState<NotificationPage | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const [panelTop, setPanelTop] = useState<number | null>(null);
  const { open, toggle, close, root, trigger } = useDisclosure();
  // Which open a read belongs to, so one left over from an open the reader has
  // already closed cannot land over the page this one asked for.
  const reads = useRef(0);
  const panelId = useId();

  useEffect(() => {
    let dropped = false;

    async function check() {
      // Nothing to show while the tab is in the background, and the limit is
      // shared with every other tab of the same account.
      if (document.hidden) return;

      const summary = await notificationSummaryAction();
      if (!dropped && summary) setUnread(summary.unread);
    }

    // Named, because removeEventListener matches on the reference: two inline
    // arrows are two different listeners and the first is never taken off.
    const onVisible = () => void check();

    const timer = window.setInterval(onVisible, POLL_MS);
    // One catch-up read when the tab comes back, since every tick that fired
    // while it was hidden did nothing.
    document.addEventListener("visibilitychange", onVisible);
    // The worker showed nothing because this tab is in front of the reader, so
    // the count has to move now rather than at the next tick.
    const stopListening = onPushSwallowed(onVisible);

    return () => {
      dropped = true;
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
      stopListening();
    };
  }, []);

  /** Opens or closes, reading the first page on the way in. */
  async function press() {
    const opening = !open;

    if (opening) {
      // Below `sm` the panel is positioned against the viewport rather than
      // the bell, so it needs the wrapper's own bottom to hang from.
      const bottom = root.current?.getBoundingClientRect().bottom;
      if (bottom !== undefined) setPanelTop(bottom);
    }

    toggle();
    if (!opening) return;

    // Dropped on the way in: the panel seeds its rows once, so a page kept
    // across the close is one it mounts on and never replaces.
    setPage(null);
    setFailure(null);
    const mine = ++reads.current;
    const result = await notificationPageAction({ cursor: null });

    // Closed and opened again while this was in flight, so it is the other
    // open's answer now.
    if (mine !== reads.current) return;

    if (!result.ok) {
      setFailure(result.message);
      return;
    }

    setPage(result.page);
    setUnread(result.page.unread);
  }

  const shown = unread > MOST_SHOWN ? `${MOST_SHOWN}+` : String(unread);

  return (
    <div ref={root} className="relative">
      <button
        ref={trigger}
        type="button"
        className={TRIGGER}
        aria-expanded={open}
        aria-haspopup="true"
        aria-controls={open ? panelId : undefined}
        aria-label={unread > 0 ? `Notifications, ${unread} unread` : "Notifications"}
        onClick={() => void press()}
      >
        <Bell className="size-5" aria-hidden />
        {unread > 0 ? (
          <span className={BADGE} aria-hidden>
            {shown}
          </span>
        ) : null}
      </button>

      {open ? (
        <>
          <div
            id={panelId}
            className={PANEL}
            style={
              panelTop === null ? undefined : ({ "--panel-top": `${panelTop}px` } as PanelStyle)
            }
          >
            {failure ? (
              <div className="p-space-md">
                <FormNotice tone="error">{failure}</FormNotice>
              </div>
            ) : null}

            {page ? (
              <NotificationPanel
                first={page}
                timeZone={timeZone}
                onUnread={setUnread}
                onLeave={close}
              />
            ) : (
              !failure && <PanelSkeleton />
            )}
          </div>

          <span className={CARET} aria-hidden />
        </>
      ) : null}
    </div>
  );
}

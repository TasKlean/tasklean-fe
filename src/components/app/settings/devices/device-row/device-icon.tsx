/**
 * A device's own icon, badged where push is on for it. A corner badge rather
 * than a pill beside the name: `This device`, `Push on` and `Signed in` were a
 * row of chips wider than the device they named.
 *
 * A client component for one thing: the badge on the reader's own device is
 * drawn from the browser rather than from the stored row, which cannot see a
 * permission revoked in browser settings.
 */

"use client";

import { Bell, Monitor, Smartphone } from "lucide-react";
import { useStoredPush } from "@/components/app/settings/devices/device-row/use-stored-push";
import { Tooltip } from "@/components/common/tooltip/tooltip";

type DeviceIconProps = {
  mobile: boolean;
  // Whether an address is stored, not whether a push arrives.
  push: boolean;
  // Whether this is the reader's own device, the only one whose browser can be
  // asked.
  current: boolean;
  // The row's own dimming, which the badge takes too: a signed-out device
  // keeps its address and nothing is reaching it.
  dim: string;
};

const WORDS = "Push notifications on";

const ICON = "text-muted-foreground size-5";

// Its own positioning context, since `Tooltip`'s anchor is `relative` on a fine
// pointer alone and the badge would escape to the page on a touch screen.
const ANCHOR = "relative flex";

// The ring is the card's own colour, so the badge reads as sitting over the
// icon rather than welded to it. Top left, which is the corner with room: the
// card's own 24px padding is to its left, where to its right are the column's
// 8px gap and the device's name, which a badge hung there touched.
const BADGE =
  "bg-success text-success-foreground ring-card absolute -top-1.5 -left-2 flex size-4.5 items-center justify-center rounded-full ring-2";

/** Renders the device's icon, with the bell that says push is on for it. */
export function DeviceIcon({ mobile, push, current, dim }: Readonly<DeviceIconProps>) {
  const badged = useStoredPush(current, push);
  const Icon = mobile ? Smartphone : Monitor;

  if (!badged) return <Icon className={`${ICON} ${dim}`} aria-hidden />;

  // Hung from the left: the icon is the row's own left-hand edge, so a centred
  // bubble runs past the card.
  return (
    <Tooltip text={WORDS} place="above-start">
      <span className={ANCHOR}>
        <Icon className={`${ICON} ${dim}`} aria-hidden />

        <span className={`${BADGE} ${dim}`}>
          <Bell className="size-2.5" aria-hidden />
        </span>

        <span className="sr-only">{WORDS}</span>
      </span>
    </Tooltip>
  );
}

/**
 * The account's own settings, checked against this browser once per document.
 *
 * Three jobs on one read. The theme cookie is a cache the API is authority
 * over; the zone cookie says which clock dates are drawn on, which is the one
 * the reader pinned or this browser's; and an account that pinned nothing is
 * told where this browser is, the notification sender needing a real zone.
 *
 * It owns the zone cookie outright. Two probes writing it fought: one wrote
 * whatever `Intl` said and refreshed, the other wrote the pin, and a pinned
 * zone that was not the browser's refreshed the page forever.
 *
 * Renders nothing.
 */

"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { syncSettingsAction } from "@/app/(app)/actions/actions";
import { paintTheme } from "@/lib/preferences/theme-paint/theme-paint";
import { ZONE_COOKIE_NAME, isTimeZone } from "@/lib/time/zone/zone";

/** Reads one cookie in the browser. */
function readCookie(name: string): string | undefined {
  const match = document.cookie.split("; ").find((pair) => pair.startsWith(`${name}=`));

  return match ? decodeURIComponent(match.slice(name.length + 1)) : undefined;
}

/** Runs the check after the paint, and acts on whatever disagreed. */
export function SettingsProbe() {
  const router = useRouter();

  useEffect(() => {
    // The browser's live zone, not the cookie's: on a first document the
    // cookie is still the fallback, and sending that would store UTC.
    const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;

    syncSettingsAction(isTimeZone(zone) ? zone : undefined)
      .then((sync) => {
        // No re-render of a route below this one can write the attribute.
        if (sync.theme) paintTheme(sync.theme);

        // Checked rather than assumed: where cookies are blocked the action's
        // write is a silent no-op, and refreshing on that never ends.
        if (sync.zone && readCookie(ZONE_COOKIE_NAME) === sync.zone) router.refresh();
      })
      .catch(() => {});
  }, [router]);

  return null;
}

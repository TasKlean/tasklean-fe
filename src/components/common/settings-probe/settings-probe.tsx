/**
 * The account's own settings, checked against this browser once per document.
 *
 * Two jobs on one read. The theme cookie is a cache the API is authority over,
 * so a scheme chosen elsewhere is painted here; and the stored zone is kept
 * current for whoever never pinned one, since the notification sender needs a
 * real zone whatever the flag says.
 */

"use client";

import { useEffect } from "react";
import { syncSettingsAction } from "@/app/(app)/actions/actions";
import { paintTheme } from "@/lib/preferences/theme-paint/theme-paint";
import { isTimeZone } from "@/lib/time/zone/zone";

export function SettingsProbe() {
  useEffect(() => {
    // The browser's live zone, not the cookie's: on a first document the
    // cookie is still the fallback, and writing that would store UTC.
    const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;

    // No cleanup: the attribute is global and painting the saved theme is
    // idempotent, so an answer that lands after an unmount is still the right one.
    syncSettingsAction(isTimeZone(zone) ? zone : undefined)
      .then((theme) => {
        if (theme) paintTheme(theme);
      })
      .catch(() => {});
  }, []);

  return null;
}

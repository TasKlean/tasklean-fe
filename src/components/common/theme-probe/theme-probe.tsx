/**
 * Keeps this browser's painted scheme honest against the account's own. The
 * theme is cached in a cookie so the server paints it in the first byte of
 * HTML, and a choice made on another device would otherwise never arrive.
 *
 * It asks after the page is painted rather than before: Proxy used to re-read
 * on every document request, which put one API call in front of every hard
 * load. The cost is that a scheme changed elsewhere is corrected a moment late,
 * where it used to be right on arrival.
 *
 * Renders nothing.
 */

"use client";

import { useEffect } from "react";
import { syncThemeAction } from "@/app/(app)/actions/actions";
import { paintTheme } from "@/lib/preferences/theme-paint/theme-paint";

/** Corrects the painted scheme once per document, where it has drifted. */
export function ThemeProbe() {
  useEffect(() => {
    // No cleanup: the attribute is global and painting the saved theme is
    // idempotent, so an answer that lands after an unmount is still the right one.
    syncThemeAction()
      .then((theme) => {
        if (theme) paintTheme(theme);
      })
      .catch(() => {});
  }, []);

  return null;
}

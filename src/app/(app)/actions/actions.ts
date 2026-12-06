/**
 * The Server Actions behind the signed-in shell. Logout is here rather than
 * with a route because the header owns it, and the header spans every page, and
 * the theme check is here for the same reason.
 */

"use server";

import { redirect } from "next/navigation";
import { deviceHeaders } from "@/lib/auth/device/device";
import { clearSession, getSession } from "@/lib/auth/session/session";
import { revokeSession } from "@/lib/auth/tokens/logout/logout";
import { getPreferences } from "@/lib/preferences/preferences";
import type { Theme } from "@/lib/preferences/preferences.types";
import { readTheme, writeTheme } from "@/lib/preferences/theme-cookie/theme-cookie";

/** Ends the session and returns the visitor to the public site. */
export async function logoutAction(): Promise<void> {
  const session = await getSession();

  if (session) {
    // Best effort: a refused revoke must not strand someone in a session they
    // already asked to leave, and the cookie below is what the browser obeys.
    await revokeSession(session.refreshToken, await deviceHeaders()).catch(() => {});
  }

  await clearSession();
  // The marker is for the other tabs, not this one: the home page posts it to
  // them, and only once the cookie above is actually gone.
  redirect("/?signedOut=1");
}

/**
 * Checks the cached theme against the account's own and corrects the cache.
 *
 * The API is the authority and the cookie is a cache, so a scheme chosen on
 * another device has to arrive somehow. This runs after the page is painted
 * rather than in front of it, which is why it answers with the theme instead of
 * relying on a re-render: `data-theme` sits on <html>, which no re-render of a
 * route below it can touch.
 *
 * @returns The saved theme where it differs from what this browser was painted
 * with, and null where they agree or the read failed. A failure keeps the cached
 * colour: it must cost a correction, never the page.
 */
export async function syncThemeAction(): Promise<Theme | null> {
  const session = await getSession();
  if (!session) return null;

  try {
    const { theme } = await getPreferences();
    if (theme === (await readTheme())) return null;

    await writeTheme(theme);
    return theme;
  } catch {
    return null;
  }
}

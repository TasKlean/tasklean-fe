/**
 * The zone cache on the server, read and written. The probe is what decides
 * which zone goes in it, that answer needing the account's own settings as well
 * as the browser.
 */

import "server-only";

import { cookies } from "next/headers";
import { ZONE_COOKIE_NAME, ZONE_MAX_AGE_SECONDS, asTimeZone } from "@/lib/time/zone/zone";

// Not `httpOnly`, unlike the theme's: the probe reads it back to check the
// write landed, since refreshing on a cookie a browser refused never ends.
const ZONE_COOKIE_OPTIONS = {
  httpOnly: false,
  // NODE_ENV is Next's own variable, not app config, so it skips env.ts.
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax",
  path: "/",
  maxAge: ZONE_MAX_AGE_SECONDS,
} as const;

/**
 * Reads the zone this browser reported.
 *
 * @returns The cached zone, or UTC when there is nothing usable, which is a
 * first visit and a reader who blocks cookies alike.
 */
export async function readTimeZone(): Promise<string> {
  return asTimeZone((await cookies()).get(ZONE_COOKIE_NAME)?.value);
}

/**
 * Caches the zone the reader's dates are drawn in.
 *
 * @param zone An IANA name, already checked by the caller.
 */
export async function writeTimeZone(zone: string): Promise<void> {
  (await cookies()).set(ZONE_COOKIE_NAME, zone, ZONE_COOKIE_OPTIONS);
}

/**
 * The time zone section's Server Action.
 *
 * It writes the zone cache as well as the account, since that cookie is what
 * every date on screen is drawn from: leaving it to the probe would redraw the
 * app a document late.
 */

"use server";

import { actionFailureMessage } from "@/lib/api/action-failure/action-failure";
import { GENERIC_FAILURE } from "@/lib/api/errors";
import { getPreferences, savePreferences } from "@/lib/preferences/preferences";
import { parseTimeZone } from "@/lib/validation/forms/time-zone.schema/time-zone.schema";
import { writeTimeZone } from "@/lib/time/zone/zone-cookie";

export type TimeZoneActionState = {
  error: string | null;
  // The visible success state, the page it returns to looking much as it did.
  done?: boolean;
  // What is now stored. Writing the cookie re-renders the route, but pinning
  // the zone already held writes no cookie, so the form would go on claiming
  // the save never happened.
  saved?: { timeZone: string; deviceFixed: boolean };
};

/** Saves the account's clock, and the cache the app's own dates read. */
export async function saveTimeZoneAction(
  _previous: TimeZoneActionState,
  formData: FormData,
): Promise<TimeZoneActionState> {
  const parsed = parseTimeZone(Object.fromEntries(formData));

  if (!parsed.ok) return { error: parsed.errors.timeZone ?? GENERIC_FAILURE };

  try {
    // A whole-document replace, so theme and locale go back with it or saving
    // the zone would clear them.
    const current = await getPreferences();

    await savePreferences({
      ...current,
      timeZone: parsed.values.timeZone,
      tzDeviceFixed: parsed.values.deviceFixed,
    });

    await writeTimeZone(parsed.values.timeZone);
  } catch (error) {
    return { error: actionFailureMessage(error) };
  }

  return {
    error: null,
    done: true,
    saved: { timeZone: parsed.values.timeZone, deviceFixed: parsed.values.deviceFixed },
  };
}

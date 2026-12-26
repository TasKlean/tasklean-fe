/**
 * The notifications page's Server Action. The form posts what should be on and
 * one replace writes the lot, so nothing is read before or after and nothing
 * is revalidated: the endpoint answers with the settings it resolved, which is
 * what the page then shows.
 */

"use server";

import { actionFailureMessage } from "@/lib/api/action-failure/action-failure";
import { GENERIC_FAILURE } from "@/lib/api/errors";
import { requestFrom, resetRequest } from "@/lib/notifications/settings/grid/grid";
import { saveNotificationSettings } from "@/lib/notifications/settings/settings";
import type { NotificationSettings } from "@/lib/notifications/settings/settings.types";
import { parseNotificationSettings } from "@/lib/validation/forms/notification-settings.schema/notification-settings.schema";

export type NotificationSettingsState = {
  error: string | null;
  // What was saved, so the page shows that rather than what was asked for.
  settings?: NotificationSettings;
  // Which press landed, because the two say different things afterwards.
  done?: "saved" | "reset";
};

/** Saves every switch the form reported, or puts them all back, in one press. */
export async function saveNotificationSettingsAction(
  _previous: NotificationSettingsState,
  formData: FormData,
): Promise<NotificationSettingsState> {
  // A checkbox group repeats its name, which `Object.fromEntries` collapses to
  // the last value, so those three are read with `getAll` over the rest.
  const parsed = parseNotificationSettings({
    ...Object.fromEntries(formData),
    event: formData.getAll("event").map(String),
    email: formData.getAll("email").map(String),
    push: formData.getAll("push").map(String),
  });
  // Only a tampered form reaches this: every value is one the page rendered.
  if (!parsed.ok) return { error: GENERIC_FAILURE };

  const { event, email, push, quietHoursStart, quietHoursEnd, intent } = parsed.values;
  const quietHours = { start: quietHoursStart ?? null, end: quietHoursEnd ?? null };
  const resetting = intent === "reset";
  let settings: NotificationSettings;

  try {
    // Every row goes, so a change made on another device since this page
    // loaded is replaced by what the person in front of it chose.
    settings = await saveNotificationSettings(
      resetting ? resetRequest(quietHours) : requestFrom(event, { email, push }, quietHours),
    );
  } catch (error) {
    return { error: actionFailureMessage(error) };
  }

  return { error: null, settings, done: resetting ? "reset" : "saved" };
}

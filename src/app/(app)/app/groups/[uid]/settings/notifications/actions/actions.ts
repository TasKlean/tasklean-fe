/**
 * The group notifications page's Server Action. The form posts the rows it
 * drew and the ones the reader kept, and one replace writes the lot, so
 * nothing is read before or after and nothing is revalidated: the endpoint
 * answers with the settings as they now resolve, which is what the page shows.
 */

"use server";

import { actionFailureMessage } from "@/lib/api/action-failure/action-failure";
import { GENERIC_FAILURE } from "@/lib/api/errors";
import { saveMemberSettings } from "@/lib/notifications/settings/member/member";
import type { MemberSettings } from "@/lib/notifications/settings/member/member.types";
import { memberSettingsRefusal } from "@/lib/notifications/settings/member/refusals/refusals";
import { parseMemberSettings } from "@/lib/validation/forms/member-settings.schema/member-settings.schema";

export type MemberSettingsState = {
  error: string | null;
  // What was saved, so the page draws how it now resolves rather than what was
  // asked for: a silence turns both channels off, which only the backend knows.
  settings?: MemberSettings;
  saved?: boolean;
};

/** Saves which of a group's notifications reach the reader, in one press. */
export async function saveMemberSettingsAction(
  _previous: MemberSettingsState,
  formData: FormData,
): Promise<MemberSettingsState> {
  // A checkbox group repeats its name, which `Object.fromEntries` collapses to
  // the last value, so those two are read with `getAll` over the rest.
  const parsed = parseMemberSettings({
    ...Object.fromEntries(formData),
    event: formData.getAll("event").map(String),
    notify: formData.getAll("notify").map(String),
  });
  // Only a tampered form reaches this: every value is one the page rendered.
  if (!parsed.ok) return { error: GENERIC_FAILURE };

  const { memberUid, event, notify } = parsed.values;
  // A switch that is off posts nothing, so the silences are the rows the form
  // drew less the ones it kept.
  const mutedEvents = event.filter((name) => !notify.includes(name));

  try {
    return {
      error: null,
      saved: true,
      settings: await saveMemberSettings(memberUid, { mutedEvents }),
    };
  } catch (error) {
    return { error: memberSettingsRefusal(error) ?? actionFailureMessage(error) };
  }
}

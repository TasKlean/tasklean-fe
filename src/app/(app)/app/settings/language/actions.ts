/**
 * The language section's Server Action. Nothing in the interface is translated
 * yet, so this stores the choice and changes nothing else.
 */

"use server";

import { actionFailureMessage } from "@/lib/api/action-failure/action-failure";
import { GENERIC_FAILURE } from "@/lib/api/errors";
import { getPreferences, savePreferences } from "@/lib/preferences/preferences";
import type { AppLocale } from "@/lib/preferences/preferences.types";
import { parseLanguage } from "@/lib/validation/forms/language.schema/language.schema";

export type LanguageActionState = {
  error: string | null;
  // The visible success state, since the page it returns to looks unchanged.
  done?: boolean;
  // What is now stored. The action revalidates nothing, so without it the form
  // would compare its picker against the language the page loaded with and go
  // on claiming the save never happened.
  locale?: AppLocale;
};

/** Saves the chosen language. */
export async function saveLanguageAction(
  _previous: LanguageActionState,
  formData: FormData,
): Promise<LanguageActionState> {
  const parsed = parseLanguage(Object.fromEntries(formData));
  if (!parsed.ok) return { error: parsed.errors.locale ?? GENERIC_FAILURE };

  try {
    // The endpoint replaces both preferences, so the saved theme has to go back
    // with the language or saving one would reset the other.
    const current = await getPreferences();
    await savePreferences({ ...current, locale: parsed.values.locale });
  } catch (error) {
    return { error: actionFailureMessage(error) };
  }

  return { error: null, done: true, locale: parsed.values.locale };
}

/**
 * The language picker. A dropdown rather than cards, since the list of
 * languages will grow, and ours rather than the OS menu, which cannot be
 * themed. Nothing opens without JavaScript, which `LocaleSelect` records.
 */

"use client";

import { useActionState, useState } from "react";
import type { ReactNode } from "react";
import {
  type LanguageActionState,
  saveLanguageAction,
} from "@/app/(app)/app/settings/language/actions";
import { LocaleSelect } from "@/components/app/settings/language/language-form/locale-select";
import { FormNotice } from "@/components/common/form-notice";
import { SAVED, SaveStatus } from "@/components/common/save-status/save-status";
import { SETTINGS_CARD } from "@/components/app/settings/settings.styles";
import { SubmitButton } from "@/components/common/submit-button";
import type { AppLocale } from "@/lib/preferences/preferences.types";

type LanguageFormProps = {
  // The screen's own heading, laid out here so the save status can share
  // its row rather than cost a row of its own.
  heading: ReactNode;
  locale: AppLocale;
};

const INITIAL: LanguageActionState = { error: null };

/** Renders the language field and reports how saving it went. */
export function LanguageForm({ locale, heading }: Readonly<LanguageFormProps>) {
  const [state, formAction] = useActionState(saveLanguageAction, INITIAL);
  const [chosen, setChosen] = useState(locale);

  // A save that landed is the new starting point, since nothing revalidates.
  const saved = state.locale ?? locale;

  return (
    <div className="gap-space-md flex flex-col">
      {state.error ? <FormNotice tone="error">{state.error}</FormNotice> : null}

      {/* On the title's own row, at its right-hand end: a line of its own
          under the heading cost 44px of empty space on every visit. */}
      <div className="gap-space-sm flex items-start">
        {heading}

        <div className="shrink-0 pt-1">
          <SaveStatus dirty={chosen !== saved} saved={state.done ? SAVED : null} />
        </div>
      </div>

      <div className={SETTINGS_CARD}>
        {/* No onReset: the value rides in a hidden input, whose attribute React
            keeps current, so the reset after an action restores the same value. */}
        <form action={formAction} className="gap-space-md flex max-w-sm flex-col">
          <LocaleSelect label="Language" name="locale" value={chosen} onChange={setChosen} />

          <SubmitButton pendingLabel="Saving your language…" disabled={chosen === saved}>
            Save language
          </SubmitButton>
        </form>
      </div>
    </div>
  );
}

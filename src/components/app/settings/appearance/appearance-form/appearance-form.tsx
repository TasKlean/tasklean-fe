/**
 * The theme picker: one form, three submit buttons, so a single click saves
 * whether or not JavaScript is running. The repaint happens here rather than
 * waiting for the answer, because `data-theme` sits on <html>, above this
 * route, where a Server Action's re-render cannot reach it.
 */

"use client";

import { useActionState, useEffect, useState } from "react";
import type { ReactNode } from "react";
import { Check, Loader2 } from "lucide-react";
import {
  type AppearanceActionState,
  saveAppearanceAction,
} from "@/app/(app)/app/settings/appearance/actions";
import { paintTheme } from "@/lib/preferences/theme-paint/theme-paint";
import { ThemePreview } from "@/components/app/settings/appearance/theme-preview/theme-preview";
import { FormNotice } from "@/components/common/form-notice";
import { SAVED, SaveStatus } from "@/components/common/save-status/save-status";
import { SETTINGS_CARD } from "@/components/app/settings/settings.styles";
import { THEMES, type Theme } from "@/lib/preferences/preferences.types";

type AppearanceFormProps = {
  // The screen's own heading, laid out here so the save status can share
  // its row rather than cost a row of its own.
  heading: ReactNode;
  // The saved theme, which the server has already painted the page with.
  theme: Theme;
};

const INITIAL: AppearanceActionState = { error: null };

const LABELS: Record<Theme, { name: string; hint: string }> = {
  SYSTEM: { name: "System", hint: "Match your device" },
  DARK: { name: "Dark", hint: "Always dark" },
  LIGHT: { name: "Light", hint: "Always light" },
};

/** Renders the three schemes and reports how saving one went. */
export function AppearanceForm({ theme, heading }: Readonly<AppearanceFormProps>) {
  const [state, formAction, pending] = useActionState(saveAppearanceAction, INITIAL);
  const [picked, setPicked] = useState<Theme | null>(null);

  // Derived rather than stored: a refused save must not leave the picker
  // claiming a theme the account does not have.
  const chosen = state.error ? theme : (picked ?? theme);

  useEffect(() => {
    if (state.error) paintTheme(theme);
  }, [state.error, theme]);

  return (
    <div className="gap-space-md flex flex-col">
      {state.error ? <FormNotice tone="error">{state.error}</FormNotice> : null}

      {/* Never unsaved: each swatch is a submit, so the press is the save. */}
      {/* On the title's own row, at its right-hand end: a line of its own
          under the heading cost 44px of empty space on every visit. */}
      <div className="gap-space-sm flex items-start">
        {heading}

        <div className="shrink-0 pt-1">
          <SaveStatus dirty={false} saved={state.done ? SAVED : null} />
        </div>
      </div>

      <form action={formAction} className={SETTINGS_CARD}>
        <fieldset disabled={pending}>
          <legend className="sr-only">Colour scheme</legend>

          <div className="gap-space-sm grid grid-cols-1 sm:grid-cols-3">
            {THEMES.map((option) => {
              const active = chosen === option;

              return (
                <button
                  key={option}
                  type="submit"
                  name="theme"
                  value={option}
                  aria-pressed={active}
                  onClick={() => {
                    setPicked(option);
                    paintTheme(option);
                  }}
                  className={`p-space-sm gap-space-md sm:p-space-md sm:gap-space-xs focus-visible:ring-ring flex items-center rounded-xl border text-left transition-colors focus-visible:ring-2 focus-visible:outline-none sm:flex-col sm:items-stretch ${
                    active
                      ? "border-primary bg-accent/40"
                      : "border-border/60 hover:bg-muted bg-card"
                  }`}
                >
                  {/* A thumbnail beside the text on a phone, where three of
                      these in one row leave each option under 100px wide. */}
                  <span className="block w-16 shrink-0 sm:w-full">
                    <ThemePreview theme={option} />
                  </span>

                  <span className="gap-space-xs flex min-w-0 flex-1 flex-col sm:flex-none">
                    <span className="gap-space-xs flex items-center justify-between sm:justify-start">
                      <span className="text-label-lg text-foreground">{LABELS[option].name}</span>

                      {active && pending ? (
                        <Loader2
                          className="text-primary size-4 shrink-0 motion-safe:animate-spin"
                          aria-hidden
                        />
                      ) : null}

                      {active && !pending ? (
                        <Check className="text-primary size-4 shrink-0" aria-hidden />
                      ) : null}
                    </span>

                    <span className="text-label-sm text-muted-foreground">
                      {LABELS[option].hint}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
        </fieldset>
      </form>
    </div>
  );
}

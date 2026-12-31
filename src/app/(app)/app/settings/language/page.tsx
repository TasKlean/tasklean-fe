import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { LanguageForm } from "@/components/app/settings/language/language-form/language-form";
import { BackLink } from "@/components/auth/back-link";
import { LoadError } from "@/components/common/load-error";
import { isApiError } from "@/lib/api/errors";
import { isSessionExpiredError } from "@/lib/api/server/server";
import { getPreferences } from "@/lib/preferences/preferences";
import type { Preferences } from "@/lib/preferences/preferences.types";

export const metadata: Metadata = {
  title: "Language",
};

/** Renders the language picker. */
export default async function LanguagePage() {
  let preferences: Preferences | null = null;
  let failure: string | null = null;

  try {
    preferences = await getPreferences();
  } catch (error) {
    // A render cannot clear the cookie, so hand it back to Proxy via /login.
    if (isSessionExpiredError(error)) redirect("/login");

    if (!isApiError(error)) throw error;
    failure = error.message;
  }

  const heading = (
    <div key="heading" className="gap-space-xs flex min-w-0 flex-1 flex-col">
      <h2 className="text-headline-sm text-foreground">Language</h2>
      <p className="text-body-md text-muted-foreground">The language your app speaks.</p>
    </div>
  );

  return (
    <section className="gap-space-md flex flex-col">
      <div className="flex items-center lg:hidden">
        <BackLink href="/app/settings" label="Back to settings" />
      </div>

      {failure || !preferences ? (
        <>
          {heading}

          <LoadError
            title="We could not load your language."
            message={failure ?? "Please try again."}
          />
        </>
      ) : (
        <LanguageForm locale={preferences.locale} heading={heading} />
      )}
    </section>
  );
}

import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { BackLink } from "@/components/auth/back-link";
import { LoadError } from "@/components/common/load-error";
import { TimeZoneForm } from "@/components/app/settings/time-zone/time-zone-form/time-zone-form";
import { isApiError } from "@/lib/api/errors";
import { isSessionExpiredError } from "@/lib/api/server/server";
import { getPreferences } from "@/lib/preferences/preferences";
import type { Preferences } from "@/lib/preferences/preferences.types";
import { readTimeZone } from "@/lib/time/zone/zone-cookie";
import { zoneRegions } from "@/lib/time/zone-options/zone-options";

export const metadata: Metadata = {
  title: "Time zone",
};

/** Renders the account's clock. */
export default async function TimeZonePage() {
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

  // The cache, which is this device's own zone until a pin replaces it, so it
  // is the server's best guess and the browser corrects it.
  const cached = await readTimeZone();
  const now = new Date();

  const heading = (
    <div key="heading" className="gap-space-xs flex min-w-0 flex-1 flex-col">
      <h2 className="text-headline-sm text-foreground">Time zone</h2>

      <p className="text-body-md text-muted-foreground">
        The clock your dates are drawn on, and the one your emails and notifications are written in.
      </p>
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
            title="We could not load your time zone."
            message={failure ?? "Please try again."}
          />
        </>
      ) : (
        <TimeZoneForm
          zone={preferences.timeZone ?? cached}
          deviceFixed={preferences.tzDeviceFixed}
          regions={zoneRegions(now)}
          serverZone={cached}
          now={now.getTime()}
          heading={heading}
        />
      )}
    </section>
  );
}

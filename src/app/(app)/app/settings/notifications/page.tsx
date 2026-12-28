import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { PushBand } from "@/components/app/settings/notifications/push-band/push-band";
import { NotificationsForm } from "@/components/app/settings/notifications/notifications-form/notifications-form";
import { SCREEN_NOTE } from "@/components/app/settings/notifications/notifications-form/notifications-form.labels";
import { BackLink } from "@/components/auth/back-link";
import { InfoTip } from "@/components/common/info-tip/info-tip";
import { LoadError } from "@/components/common/load-error";
import { isApiError } from "@/lib/api/errors";
import { isSessionExpiredError } from "@/lib/api/server/server";
import { getNotificationSettings } from "@/lib/notifications/settings/settings";
import type { NotificationSettings } from "@/lib/notifications/settings/settings.types";

export const metadata: Metadata = {
  title: "Notifications",
};

/** Renders every configurable event, with a switch per channel. */
export default async function NotificationsPage() {
  let settings: NotificationSettings | null = null;
  let failure: string | null = null;

  try {
    settings = await getNotificationSettings();
  } catch (error) {
    // A render cannot clear the cookie, so hand it back to Proxy via /login.
    if (isSessionExpiredError(error)) redirect("/login");

    if (!isApiError(error)) throw error;
    failure = error.message;
  }

  // The form lays this out, so the save can share its row from `lg`. React
  // validates an element handed across as a prop like a list child.
  const heading = (
    <div key="heading" className="gap-space-xs flex items-center">
      <h2 className="text-headline-sm text-foreground">Notifications</h2>
      <InfoTip label="Notifications" text={SCREEN_NOTE} place="under" />
    </div>
  );

  return (
    <section className="gap-space-md flex flex-col">
      <div className="flex items-center lg:hidden">
        <BackLink href="/app/settings" label="Back to settings" />
      </div>

      {failure || !settings ? (
        <>
          {heading}

          <LoadError
            title="We could not load your notifications."
            message={failure ?? "Please try again."}
          />
        </>
      ) : (
        <>
          <PushBand />

          <NotificationsForm settings={settings} heading={heading} />
        </>
      )}
    </section>
  );
}

import type { Metadata } from "next";
import { loadMemberSettings } from "@/app/(app)/app/groups/[uid]/settings/notifications/page.helpers";
import { GroupNotifications } from "@/components/app/group/settings/group-notifications/group-notifications";
import { SettingsSection } from "@/components/app/group/settings/settings-section";
import { SCREEN_NOTE } from "@/components/app/group/settings/group-notifications/group-notifications.labels";
import { LoadError } from "@/components/common/load-error";

export const metadata: Metadata = {
  title: "Notifications",
};

/** Renders which of this group's notifications reach the reader. */
export default async function GroupNotificationsPage({
  params,
}: Readonly<{ params: Promise<{ uid: string }> }>) {
  const { uid } = await params;
  const { memberUid, settings, failure } = await loadMemberSettings(uid);

  // The shell reports a group that would not load, beside this section rather
  // than in place of it, so drawing anything here would be a second notice.
  if (!failure && !settings) return null;

  if (failure || !settings || !memberUid) {
    return (
      <SettingsSection title="Notifications" info={SCREEN_NOTE} bare>
        <LoadError
          title="We could not load these notifications."
          message={failure ?? "Please try again."}
        />
      </SettingsSection>
    );
  }

  return <GroupNotifications settings={settings} memberUid={memberUid} />;
}

import type { Metadata } from "next";
import { loadAdminGroup } from "@/app/(app)/app/groups/[uid]/settings/settings.helpers";
import { LoadError } from "@/components/common/load-error";
import { EditGroupForm } from "@/components/app/group/settings/edit-group-form/edit-group-form";
import { SettingsSection } from "@/components/app/group/settings/settings-section";

const SECTION_NOTE = "Edit this group's details. Change its name, its description or its picture.";

export const metadata: Metadata = {
  title: "Edit group",
};

/** Renders the name, description and picture everybody in the group sees. */
export default async function GroupDetailsPage({
  params,
}: PageProps<"/app/groups/[uid]/settings/details">) {
  const { uid } = await params;
  const group = await loadAdminGroup(uid);

  if (!group) return null;

  // The save is a whole-group replace, so without the zone it already holds
  // there is nothing safe to post: guessing one would move the household's
  // clock, and an empty one fails at the backend with nowhere to show it.
  if (!group.timeZone) {
    return (
      <SettingsSection title="Edit group" info={SECTION_NOTE}>
        <LoadError title="We could not load this group's details." message="Please try again." />
      </SettingsSection>
    );
  }

  return (
    <SettingsSection title="Edit group" info={SECTION_NOTE}>
      <EditGroupForm
        groupUid={uid}
        name={group.name ?? ""}
        description={group.description ?? ""}
        photoUid={group.photoUid ?? null}
        timeZone={group.timeZone}
      />
    </SettingsSection>
  );
}

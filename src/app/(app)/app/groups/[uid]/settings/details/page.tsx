import type { Metadata } from "next";
import { loadAdminGroup } from "@/app/(app)/app/groups/[uid]/settings/settings.helpers";
import { LoadError } from "@/components/common/load-error";
import { readTimeZone } from "@/lib/time/zone/zone-cookie";
import { zoneRegions, type ZoneRegion } from "@/lib/time/zone-options/zone-options";
import { EditGroupForm } from "@/components/app/group/settings/edit-group-form/edit-group-form";
import { SettingsSection } from "@/components/app/group/settings/settings-section";

/** The label a zone is offered under, so the press can name it. */
function labelFor(regions: ZoneRegion[], zone: string | null): string | null {
  if (!zone) return null;

  return (
    regions.flatMap((region) => region.options).find((option) => option.value === zone)?.label ??
    null
  );
}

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

  // The reader's own, from the cookie rather than `Intl`, so the press below
  // the picker is drawn on the server like everything else on this form.
  const browserZone = await readTimeZone();
  const now = new Date();
  const regions = zoneRegions(now);

  // Nothing safe to post without it: guessing a zone moves the household, and
  // an empty one fails at the backend with no field to show it on.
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
        regions={regions}
        browserZone={browserZone}
        browserLabel={labelFor(regions, browserZone)}
        now={now}
      />
    </SettingsSection>
  );
}

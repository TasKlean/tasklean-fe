/**
 * The rail, once the group it is about has been read. The await lives here
 * rather than in the layout because a layout that awaits cannot render its own
 * children until it finishes, which held every group screen's reads behind it.
 */

import type { LoadedGroup } from "@/app/(app)/app/groups/[uid]/group.helpers";
import { GroupSidebar } from "@/components/app/group/shell/group-sidebar/group-sidebar";
import { groupLabel } from "@/lib/groups/labels/labels";
import { isGroupAdmin } from "@/lib/groups/role/role";

type ShellRailProps = {
  uid: string;
  group: Promise<LoadedGroup>;
};

/** Renders a group's rail, or nothing at all where the group would not load. */
export async function ShellRail({ uid, group }: Readonly<ShellRailProps>) {
  const { group: loaded } = await group;

  // `ShellFailure` reports it in the section's own column, where there is room
  // for the message and the way back.
  if (!loaded) return null;

  return (
    <GroupSidebar
      uid={uid}
      name={groupLabel(loaded.name)}
      photoUid={loaded.photoUid ?? null}
      description={loaded.description?.trim() || null}
      memberCount={loaded.memberCount ?? null}
      admin={isGroupAdmin(loaded.myRole)}
    />
  );
}

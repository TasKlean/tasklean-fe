/**
 * The phone's bottom bar, once the group it is about has been read. Separate
 * from `ShellRail` because the two sit at opposite ends of the shell and so
 * cannot share one boundary.
 */

import type { LoadedGroup } from "@/app/(app)/app/groups/[uid]/group.helpers";
import { GroupBar } from "@/components/app/group/shell/group-bar/group-bar";
import { isGroupAdmin } from "@/lib/groups/role/role";

type ShellBarProps = {
  uid: string;
  group: Promise<LoadedGroup>;
};

/** Renders a group's bottom bar, or nothing where the group would not load. */
export async function ShellBar({ uid, group }: Readonly<ShellBarProps>) {
  const { group: loaded } = await group;

  if (!loaded) return null;

  const admin = isGroupAdmin(loaded.myRole);

  // Gated on the role the same way the overview's card is: only an admin is
  // sent a code, so an absent one is a permission and not a gap.
  return (
    <GroupBar uid={uid} admin={admin} inviteCode={admin ? (loaded.inviteCode ?? null) : null} />
  );
}

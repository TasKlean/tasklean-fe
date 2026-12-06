/**
 * Reading a group's roster. Its own module so the page can run it beside the
 * group read rather than behind it: the roster needs nothing from the group,
 * and the role only decides which presses a row is drawn.
 */

import "server-only";

import { redirect } from "next/navigation";
import { isApiError } from "@/lib/api/errors";
import { isSessionExpiredError } from "@/lib/api/server/server";
import type { GroupMember } from "@/lib/groups/groups.types";
import { listGroupMembers } from "@/lib/groups/members/members";
import { GROUP_UNAVAILABLE_PATH, isGroupUnavailable } from "@/lib/groups/unavailable/unavailable";

export type LoadedRoster = {
  members: GroupMember[];
  // The line shown in the list's place, which is the only failure this screen
  // reports of its own.
  failure: string | null;
};

/**
 * Reads the roster, keeping an ordinary failure to itself.
 *
 * @throws A redirect for a dead session or a group that is not the reader's,
 * neither of which is this one list's problem.
 */
export async function loadRoster(groupUid: string): Promise<LoadedRoster> {
  try {
    return { members: await listGroupMembers(groupUid), failure: null };
  } catch (error) {
    if (isSessionExpiredError(error)) redirect("/login");
    if (isGroupUnavailable(error)) redirect(GROUP_UNAVAILABLE_PATH);

    if (!isApiError(error)) throw error;
    return { members: [], failure: error.message };
  }
}

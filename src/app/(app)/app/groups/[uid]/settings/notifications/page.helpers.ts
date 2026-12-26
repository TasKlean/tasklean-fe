/**
 * The read this screen makes: the group, for the caller's own membership uid,
 * and that membership's notification settings. The two run together, since the
 * second needs only the uid the first carries and a failed group is reported
 * by the shell beside this section rather than in place of it.
 */

import "server-only";

import { loadGroup } from "@/app/(app)/app/groups/[uid]/group.helpers";
import { isApiError } from "@/lib/api/errors";
import { isSessionExpiredError } from "@/lib/api/server/server";
import { getMemberSettings } from "@/lib/notifications/settings/member/member";
import type { MemberSettings } from "@/lib/notifications/settings/member/member.types";
import { redirect } from "next/navigation";

export type LoadedMemberSettings = {
  memberUid: string | null;
  settings: MemberSettings | null;
  failure: string | null;
};

/**
 * Loads the caller's notification settings for one group.
 *
 * @returns The membership and its settings, or the line to show instead. A
 * group that would not load answers with nothing at all: the shell has already
 * said so, and a second notice beside its own would read as two failures.
 */
export async function loadMemberSettings(uid: string): Promise<LoadedMemberSettings> {
  const { group } = await loadGroup(uid);

  if (!group) return { memberUid: null, settings: null, failure: null };

  // The endpoint takes the membership rather than the group, and the group
  // read is the only call that carries it: a roster read would cost another.
  const memberUid = group.myMemberUid;
  if (!memberUid) {
    return { memberUid: null, settings: null, failure: "Please try again." };
  }

  try {
    return { memberUid, settings: await getMemberSettings(memberUid), failure: null };
  } catch (error) {
    if (isSessionExpiredError(error)) redirect("/login");

    if (!isApiError(error)) throw error;
    return { memberUid, settings: null, failure: error.message };
  }
}

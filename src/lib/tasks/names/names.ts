/**
 * The tasks a trail's pickers offer, by name. Not the board: a board answers
 * live tasks with everything a card draws, where this is names alone and
 * reaches what the group has deleted, which a trail's rows are about.
 */

import "server-only";

import { serverApi } from "@/lib/api/server/server";
import type { TaskName } from "@/lib/tasks/names/names.types";

/**
 * Reads a group's task names, deleted ones included.
 *
 * @param groupUid The group whose tasks these are, which scopes the path.
 * @param query What was typed, matched case-insensitively anywhere in a name.
 * Nothing at all asks for the first of them in name order.
 * @returns Up to 25, in name order. The cap is the endpoint's own and there is
 * no paging past it: a name not in the list is reached by typing more of it.
 * @throws SessionExpiredError when the session is gone. ApiError otherwise,
 * where 403 means the group is not the caller's or does not exist alike.
 */
export async function getTaskNames(groupUid: string, query?: string): Promise<TaskName[]> {
  const names = await serverApi<TaskName[]>(
    `/api/groups/${encodeURIComponent(groupUid)}/task-names`,
    { query: { q: query?.trim() || null } },
  );

  return Array.isArray(names) ? names : [];
}

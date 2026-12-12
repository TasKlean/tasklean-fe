/**
 * The presses a trail answers: one further page of it, and the tasks a search
 * in its filter offers. Neither revalidates anything, because the pages and the
 * panel are state the server does not hold and a re-render would throw them
 * away.
 */

"use server";

import {
  memberRoster,
  searchTasks,
} from "@/app/(app)/app/groups/[uid]/overview/activity/page.helpers";
import { GENERIC_FAILURE } from "@/lib/api/errors";
import { pageFailureMessage } from "@/lib/api/page-failure/page-failure";
import { getGroupActivity } from "@/lib/audit/audit";
import type { AuditPageResult, EntityChoice } from "@/lib/audit/audit.types";
import { auditFilterQuery } from "@/lib/audit/filter/filter";
import { readTimeZone } from "@/lib/time/zone/zone-cookie";
import { parseAuditPage } from "@/lib/validation/forms/audit-page.schema/audit-page.schema";
import { parseTaskSearch } from "@/lib/validation/forms/task-search.schema/task-search.schema";

/** Reads an action's payload as the bag of fields it should be, whatever arrived. */
function asFields(input: unknown): Record<string, unknown> {
  return typeof input === "object" && input !== null ? (input as Record<string, unknown>) : {};
}

/**
 * Loads the page that follows a cursor, in the feed the cursor was issued for.
 *
 * @param uid The group, bound on the server rather than posted.
 * @param fields The cursor the last page handed back, and the filter that page
 * was read under.
 * @returns The page and the names its rows read by, which is the roster alone:
 * every other kind an entry is about arrives named. A refusal is an answer
 * rather than a throw, because the list holding the pages has a failure slot
 * and no boundary of its own.
 */
export async function loadActivityPageAction(
  uid: string,
  fields: unknown,
): Promise<AuditPageResult> {
  // The group overwrites whatever arrived under that name, so a press can only
  // ever ask for the trail of the page it sits on.
  const parsed = parseAuditPage({ ...asFields(fields), groupUid: uid });
  if (!parsed.ok) {
    return {
      ok: false,
      message:
        parsed.errors.cursor ??
        parsed.errors.type ??
        parsed.errors.ref ??
        parsed.errors.groupUid ??
        GENERIC_FAILURE,
    };
  }

  const { groupUid, cursor, type, ref, actor, from, to } = parsed.values;
  // The same zone the first page was read in, so page two covers the days the
  // reader asked for and not the container's idea of them.
  const timeZone = await readTimeZone();

  try {
    const [page, roster] = await Promise.all([
      getGroupActivity(groupUid, {
        ...auditFilterQuery(
          {
            type: type ?? null,
            ref: ref ?? "",
            actor: actor ?? "",
            from: from ?? "",
            to: to ?? "",
          },
          timeZone,
        ),
        cursor,
      }),
      memberRoster(groupUid),
    ]);

    return { ok: true, page, names: roster.names };
  } catch (error) {
    return { ok: false, message: pageFailureMessage(error, "activity") };
  }
}

/**
 * Finds the tasks a reader is looking for in the filter's own picker.
 *
 * @param uid The group, bound on the server rather than posted.
 * @param query What was typed into the box.
 * @returns The matches in name order, deleted tasks among them, or null where
 * the search could not be made: an empty list is an answer, so a failure must
 * not be sent as one.
 */
export async function searchTasksAction(
  uid: string,
  query: unknown,
): Promise<EntityChoice[] | null> {
  const parsed = parseTaskSearch({ groupUid: uid, q: query });
  if (!parsed.ok) return null;

  return searchTasks(parsed.values.groupUid, parsed.values.q ?? "");
}

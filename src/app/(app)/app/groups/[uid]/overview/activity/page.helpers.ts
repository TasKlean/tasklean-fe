/**
 * Reading a group's trail, the pickers that narrow it, and the names its own
 * rows cannot carry. An entry names the task, group or label it is about, so
 * what is read here is the roster, whom the backend leaves unnamed on purpose,
 * and the lists the three pickers offer, all asked for with the deleted ones
 * included: a trail outlives what it describes, so a picker that offered the
 * live ones alone could not reach half of its own feed. The refusals the feed
 * can answer with are routed here too, since two of the three end the render.
 */

import { redirect } from "next/navigation";
import type { LoadedGroup } from "@/app/(app)/app/groups/[uid]/group.helpers";
import { isApiError } from "@/lib/api/errors";
import { isSessionExpiredError } from "@/lib/api/server/server";
import { getGroupActivity } from "@/lib/audit/audit";
import type {
  ActorChoice,
  AuditNames,
  AuditPage,
  EntityChoice,
  MemberChoice,
} from "@/lib/audit/audit.types";
import { nameKey } from "@/lib/audit/entity/entity";
import { ENTITY_FOR_TYPE, allowedActor, auditFilterQuery } from "@/lib/audit/filter/filter";
import type { AuditFilter } from "@/lib/audit/filter/filter.types";
import { listGroupMembers } from "@/lib/groups/members/members";
import { isGroupAdmin } from "@/lib/groups/role/role";
import { getCategories } from "@/lib/labels/categories/categories";
import { getTags } from "@/lib/labels/tags/tags";
import { GROUP_UNAVAILABLE_PATH, isGroupUnavailable } from "@/lib/groups/unavailable/unavailable";
import { getTaskNames } from "@/lib/tasks/names/names";
import { fullName } from "@/lib/users/name/name";

/** What one roster read tells a trail: who its rows are about, and who can be picked. */
export type MemberRoster = {
  // Keyed by `nameKey`, which is a row's entity type and its ref together.
  names: AuditNames;
  // The same members in the roster's order, for the control that pins the feed
  // to one membership.
  members: MemberChoice[];
  // The people behind those memberships, for the control that narrows the feed
  // to one person's actions. Shorter than `members` where a membership arrived
  // without the user behind it.
  actors: ActorChoice[];
};

/** What the screens a trail borrows names from can tell it. */
export type TrailSubjects = MemberRoster & {
  // The tasks the control that pins the feed to one offers, deleted ones among
  // them, which is the endpoint's own cap rather than a page of a board.
  tasks: EntityChoice[];
  categories: EntityChoice[];
  tags: EntityChoice[];
};

/** The first page of a trail, what its rows read by, and why it is not there. */
export type TrailView = {
  page: AuditPage;
  subjects: TrailSubjects;
  // The line shown in the feed's place, null where it loaded.
  failure: string | null;
  // The filter actually sent, which is what the screen must draw: a member
  // naming somebody else as an actor has that axis cleared.
  filter: AuditFilter;
};

const EMPTY_PAGE: AuditPage = { entries: [], nextCursor: null, total: 0 };

const EMPTY_ROSTER: MemberRoster = { names: {}, members: [], actors: [] };

const EMPTY_SUBJECTS: TrailSubjects = { ...EMPTY_ROSTER, tasks: [], categories: [], tags: [] };

/**
 * Reads what the roster can tell a trail, in one call.
 *
 * @param groupUid The group in the route.
 * @returns A name per membership, the same members in order, and the people
 * behind them. Read with `ALL`, so a row about somebody who has left still
 * reads by name and both pickers can offer them. All empty where it would not
 * load, and never a rejection.
 */
export async function memberRoster(groupUid: string): Promise<MemberRoster> {
  try {
    const roster = await listGroupMembers(groupUid, "ALL");
    const names: AuditNames = {};
    const members: MemberChoice[] = [];
    const actors: ActorChoice[] = [];

    for (const member of roster) {
      const name = fullName(member.user?.name, member.user?.lastName);
      if (!member.uid || !name) continue;

      const former = member.isActive === false;

      names[nameKey("GROUP_MEMBER", member.uid)] = { name, userUid: member.user?.uid };
      members.push({ ref: member.uid, name, former });
      if (member.user?.uid) actors.push({ ref: member.user.uid, name, former });
    }

    return { names, members, actors };
  } catch {
    // A name is decoration here, so a failed roster read costs the names and
    // the pickers, never the feed.
    return { names: {}, members: [], actors: [] };
  }
}

/**
 * Shapes one list into what a picker offers and what its rows read by.
 *
 * @param rows What a list endpoint answered with, each saying whether it is
 * still live.
 * @param type The kind they are, which keys them in the name map.
 * @returns The names, and the choices with the deleted ones sorted last, which
 * is what puts them under their own heading in the panel.
 */
function subjectsOf(
  rows: readonly { uid?: string; name?: string; isActive?: boolean }[],
  type: string,
): { names: AuditNames; choices: EntityChoice[] } {
  const names: AuditNames = {};
  const live: EntityChoice[] = [];
  const gone: EntityChoice[] = [];

  for (const row of rows) {
    if (!row.uid || !row.name) continue;

    names[nameKey(type, row.uid)] = { name: row.name };
    const deleted = row.isActive === false;
    (deleted ? gone : live).push({ ref: row.uid, name: row.name, former: deleted });
  }

  return { names, choices: [...live, ...gone] };
}

/**
 * Reads the tasks the trail's own picker offers, in name order.
 *
 * @param groupUid The group in the route.
 * @returns A name per task uid, and the same tasks as choices, the deleted ones
 * last. Empty where the read would not load, and never a rejection: a name is
 * decoration here.
 */
export async function taskSubjects(
  groupUid: string,
): Promise<{ names: AuditNames; tasks: EntityChoice[] }> {
  try {
    const { names, choices } = subjectsOf(await getTaskNames(groupUid), "TASK");

    return { names, tasks: choices };
  } catch {
    return { names: {}, tasks: [] };
  }
}

/**
 * Finds the tasks a search in the filter's picker matches.
 *
 * @param groupUid The group in the route.
 * @param query What was typed, which the endpoint matches anywhere in a name.
 * @returns The matches under the same cap the picker offers unsearched, so the
 * panel's list never changes length under the box. **Null where the read would
 * not load**, which the panel says: an empty list there would read as a
 * household with no such task, which is a different answer.
 */
export async function searchTasks(groupUid: string, query: string): Promise<EntityChoice[] | null> {
  try {
    return subjectsOf(await getTaskNames(groupUid, query), "TASK").choices;
  } catch {
    return null;
  }
}

/**
 * Reads the household's categories and tags, the deleted ones included.
 *
 * @param groupUid The group in the route.
 * @returns A name per uid and the two lists the pickers offer. Empty where
 * either read would not load, each independently of the other.
 */
export async function labelSubjects(
  groupUid: string,
): Promise<{ names: AuditNames; categories: EntityChoice[]; tags: EntityChoice[] }> {
  const [categories, tags] = await Promise.all([
    getCategories(groupUid, "ALL").catch(() => []),
    getTags(groupUid, "ALL").catch(() => []),
  ]);
  const filed = subjectsOf(categories, "CATEGORY");
  const labelled = subjectsOf(tags, "TAG");

  return {
    names: { ...filed.names, ...labelled.names },
    categories: filed.choices,
    tags: labelled.choices,
  };
}

/**
 * Reads everything a trail borrows a name from, in one round of calls.
 *
 * @param groupUid The group in the route.
 * @returns The roster, the tasks and the labels, with one name map covering
 * every ref between them.
 */
export async function trailSubjects(groupUid: string): Promise<TrailSubjects> {
  const [roster, tasks, labels] = await Promise.all([
    memberRoster(groupUid),
    taskSubjects(groupUid),
    labelSubjects(groupUid),
  ]);

  return {
    ...roster,
    names: { ...roster.names, ...tasks.names, ...labels.names },
    tasks: tasks.tasks,
    categories: labels.categories,
    tags: labels.tags,
  };
}

/**
 * Reads the names the page's own entries carry.
 *
 * @param page The page as it was read.
 * @returns A name per ref, which is what names the pill of a feed pinned to one
 * thing: a picker's list is capped, where every row of a pinned feed is about
 * the very thing that was pinned.
 */
function entryNames(page: AuditPage): AuditNames {
  const names: AuditNames = {};

  for (const entry of page.entries) {
    const { type, ref, name } = entry.entity ?? {};
    if (type && ref && name) names[nameKey(type, ref)] = { name };
  }

  return names;
}

/**
 * Resolves what the pinned entity is called.
 *
 * @param groupUid The group in the route.
 * @param filter The filter the URL carried.
 * @param groupName The open group's name, which the shell has already read.
 * @param names The names read for this view.
 * @returns The name, or null for a kind we have no screen to resolve from and
 * for a membership the roster holds no name for, where the pill that pinned it
 * names the kind instead.
 */
export function subjectName(
  groupUid: string,
  filter: AuditFilter,
  groupName: string | undefined,
  names: AuditNames,
): string | null {
  // A ref naming another group reads an empty feed, so it must not be labelled
  // with this group's name.
  if (filter.type === "group") {
    return filter.ref === groupUid ? groupName?.trim() || null : null;
  }

  if (!filter.type || !filter.ref) return null;

  return names[nameKey(ENTITY_FOR_TYPE[filter.type], filter.ref)]?.name ?? null;
}

/**
 * Reads the first page of a trail, with the roster its rows read by.
 *
 * @param groupUid The group in the route.
 * @param asked The filter the URL carried, exactly as it arrived.
 * @param timeZone The reader's zone, which the range is read in.
 * @param groupRead The group, started by the shell and not yet awaited: only an
 * actor filter needs the role, so every other feed is read while it is in
 * flight.
 * @param viewerUid The reader's own **user** uid, a member being allowed to ask
 * for their own actions and nobody else's.
 * @returns The page, what names its rows, the filter actually sent, and the
 * line to show instead where the feed was refused.
 * @throws A redirect for a dead session or a group that is not the reader's,
 * and anything that is not an `ApiError`.
 */
export async function loadTrail(
  groupUid: string,
  asked: AuditFilter,
  timeZone: string,
  groupRead: Promise<LoadedGroup>,
  viewerUid: string | null | undefined,
): Promise<TrailView> {
  // Only an actor filter needs the role, so every other feed is read while the
  // group still is: awaiting it for all of them cost this screen a whole wave.
  const filter = asked.actor
    ? allowedActor(asked, isGroupAdmin((await groupRead).group?.myRole), viewerUid)
    : asked;

  try {
    // Read together: none answers anything about another, and serially the
    // names would add their own round trips to what the reader waits for. Only
    // the feed read can reject, so a failure here is always the feed's.
    const [page, subjects] = await Promise.all([
      getGroupActivity(groupUid, auditFilterQuery(filter, timeZone)),
      trailSubjects(groupUid),
    ]);

    // The page's own names go under the lists, which are capped: a feed pinned
    // to a task none of them offers is still named by its own rows.
    return {
      page,
      subjects: { ...subjects, names: { ...entryNames(page), ...subjects.names } },
      failure: null,
      filter,
    };
  } catch (error) {
    if (isSessionExpiredError(error)) redirect("/login");
    // An actor filter is refused with a 403 carrying no code, so a feed that
    // asked for one must not read that as the group being gone and bounce.
    if (!filter.actor && isGroupUnavailable(error)) redirect(GROUP_UNAVAILABLE_PATH);

    if (!isApiError(error)) throw error;

    return { page: EMPTY_PAGE, subjects: EMPTY_SUBJECTS, failure: error.message, filter };
  }
}

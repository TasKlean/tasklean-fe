/**
 * Reading everything a board draws. Seven reads at the most, run together and
 * reported separately: the rows, the roster, the two label lists and the open
 * task's own history answer different questions, so a failed label read costs
 * a filter menu rather than the board.
 *
 * The open task is read by uid rather than picked out of the page, because
 * `?task=` may name one the current filter or page does not hold, and a uid
 * that is gone leaves the panel empty rather than taking the reader anywhere.
 */

import "server-only";

import { redirect } from "next/navigation";
import type { LoadedGroup } from "@/app/(app)/app/groups/[uid]/group.helpers";
import { isApiError } from "@/lib/api/errors";
import { isSessionExpiredError } from "@/lib/api/server/server";
import { listGroupMembers } from "@/lib/groups/members/members";
import { GROUP_UNAVAILABLE_PATH, isGroupUnavailable } from "@/lib/groups/unavailable/unavailable";
import { getCategories } from "@/lib/labels/categories/categories";
import type { Category } from "@/lib/labels/categories/categories.types";
import { getTags } from "@/lib/labels/tags/tags";
import type { Tag } from "@/lib/labels/tags/tags.types";
import { getCompletion, getTaskHistory } from "@/lib/tasks/completions/completions";
import { canSkipRound, roundAlreadyDone } from "@/lib/tasks/completions/completions.helpers";
import type { RoundPage, TaskCompletion } from "@/lib/tasks/completions/completions.types";
import { taskApiQuery } from "@/lib/tasks/filter/filter";
import type { LabelChoice, TaskQuery, WhoChoice } from "@/lib/tasks/filter/filter.types";
import { assignedElsewhere, canEditTask, canUndoRound } from "@/lib/tasks/permissions/permissions";
import { getBoard, getTask } from "@/lib/tasks/tasks/tasks";
import type { Task, TaskBoard } from "@/lib/tasks/tasks/tasks.types";
import { fullName } from "@/lib/users/name/name";

// What the open task's own panel is drawn from, none of which is a read.
export type OpenTaskFacts = {
  editable: boolean;
  // Whose task it is where it is not the reader's to do, which the dead
  // Complete press names.
  heldBy: string | null;
  // The round already recorded ahead of schedule, which holds the next back.
  doneFor: string | null;
  skippable: boolean;
  // The newest round, the only one the endpoint takes back.
  newestUid: string | null;
  undoable: boolean;
};

export type LoadedBoard = {
  board: TaskBoard;
  // The line shown in the board's place, which is the only failure that costs
  // the screen anything a reader came for.
  failure: string | null;
  members: WhoChoice[];
  categories: Category[];
  tags: LabelChoice[];
  // The task `?task=` named, or null when it named none or named one that is
  // gone: a stale link opens the board rather than an error.
  open: Task | null;
  // The first page of that task's rounds. A failed read costs the history
  // section and nothing else.
  history: RoundPage | null;
  // The round `?round=` named, or null when it named none or named one that is
  // gone, which opens the task's own facts instead.
  round: TaskCompletion | null;
};

/**
 * Runs one read, keeping its failure to itself.
 *
 * @param fallback What this read is worth when it fails, which for everything
 * but the board is an empty list.
 * @throws A redirect for a dead session or a group that is not the reader's,
 * and anything that is not an `ApiError`: neither is one read's problem.
 */
async function quietly<Value>(read: () => Promise<Value>, fallback: Value): Promise<Value> {
  try {
    return await read();
  } catch (error) {
    if (isSessionExpiredError(error)) redirect("/login");
    if (isGroupUnavailable(error)) redirect(GROUP_UNAVAILABLE_PATH);

    if (!isApiError(error)) throw error;
    return fallback;
  }
}

/**
 * Runs one read of what `?task=` or `?round=` named.
 *
 * @returns The thing, or null where it is gone. A 404 here is that uid rather
 * than the group, which `quietly` cannot tell apart: `isGroupUnavailable`
 * answers for both statuses, so a link to a deleted task bounced the reader
 * out of the group instead of opening the board with an empty panel.
 */
async function named<Value>(read: () => Promise<Value>): Promise<Value | null> {
  try {
    return await read();
  } catch (error) {
    if (isSessionExpiredError(error)) redirect("/login");
    if (isApiError(error) && error.status === 404) return null;
    if (isGroupUnavailable(error)) redirect(GROUP_UNAVAILABLE_PATH);

    if (!isApiError(error)) throw error;
    return null;
  }
}

/**
 * Reads the board itself, which is the one failure worth reporting.
 *
 * @param groupRead The group, still in flight. Only `who=me` resolves to a
 * membership uid, so every other board starts this read without waiting on it.
 */
async function readBoard(
  groupUid: string,
  query: TaskQuery,
  groupRead: Promise<LoadedGroup>,
): Promise<{ board: TaskBoard; failure: string | null }> {
  const myMemberUid =
    query.who.kind === "me" ? ((await groupRead).group?.myMemberUid ?? null) : null;

  try {
    return { board: await getBoard(groupUid, taskApiQuery(query, myMemberUid)), failure: null };
  } catch (error) {
    if (isSessionExpiredError(error)) redirect("/login");
    if (isGroupUnavailable(error)) redirect(GROUP_UNAVAILABLE_PATH);

    if (!isApiError(error)) throw error;
    return { board: {}, failure: error.message };
  }
}

/** Narrows a roster into the people a filter row can name. */
function whoChoices(
  roster: Awaited<ReturnType<typeof listGroupMembers>>,
  myMemberUid: string | null,
): WhoChoice[] {
  const choices: WhoChoice[] = [];

  for (const member of roster) {
    const name = fullName(member.user?.name, member.user?.lastName);
    if (!member.uid || !name) continue;

    choices.push({
      memberUid: member.uid,
      name,
      former: member.isActive === false,
      self: member.uid === myMemberUid,
    });
  }

  return choices;
}

/** Narrows a category list into the rows a filter menu names them by. */
export function categoryChoices(categories: readonly Category[]): LabelChoice[] {
  const choices: LabelChoice[] = [];

  for (const category of categories) {
    if (!category.uid || !category.name) continue;

    choices.push({
      uid: category.uid,
      name: category.name,
      color: category.color,
      icon: category.icon,
    });
  }

  return choices;
}

/** Narrows a tag list into the rows a filter menu names them by. */
function labelChoices(tags: Tag[]): LabelChoice[] {
  const choices: LabelChoice[] = [];

  for (const tag of tags) {
    if (tag.uid && tag.name) choices.push({ uid: tag.uid, name: tag.name, color: tag.color });
  }

  return choices;
}

/**
 * Reads a group's board and everything its controls offer.
 *
 * @param groupUid The group in the route.
 * @param query The board's query, already read out of the URL.
 * @param groupRead The group, started by the layout and not yet awaited: the
 * roster, the labels and the open task need nothing from it, so they are read
 * while it is still in flight.
 * @param openUid The task `?task=` named, if any.
 * @param openRound The round `?round=` named, if any, read by uid because the
 * page it sits on may not be the one the list has loaded.
 */
export async function loadBoard(
  groupUid: string,
  query: TaskQuery,
  groupRead: Promise<LoadedGroup>,
  openUid: string,
  openRound: string | null,
): Promise<LoadedBoard> {
  const [result, roster, categories, tags, open, history, round] = await Promise.all([
    readBoard(groupUid, query, groupRead),
    quietly(() => listGroupMembers(groupUid, "ALL"), []),
    quietly(() => getCategories(groupUid), []),
    quietly(() => getTags(groupUid), []),
    openUid ? named(() => getTask(openUid)) : Promise.resolve(null),
    openUid ? named(() => getTaskHistory(openUid)) : Promise.resolve(null),
    openRound ? named(() => getCompletion(openRound)) : Promise.resolve(null),
  ]);

  // Resolved already: every read above either awaited it or outlived it.
  const { group } = await groupRead;

  return {
    board: result.board,
    failure: result.failure,
    members: whoChoices(roster, group?.myMemberUid ?? null),
    categories,
    tags: labelChoices(tags),
    open,
    history,
    round,
  };
}

/**
 * Works out what the panel needs to know about the task `?task=` opened.
 *
 * @param open The task, or null where none is open, which is every field false
 * or null.
 * @param history Its first page of rounds, which the newest round and the
 * early-completion check are read off.
 * @returns Who the task is held by, which round is already done, and what the
 * reader may do with it. Here rather than in the page because these are facts
 * about the task, and a page is wiring.
 */
export function openTaskFacts(
  open: Task | null,
  history: RoundPage | null,
  myMemberUid: string | null,
  myRole: string | undefined,
  now: Date,
  timeZone: string,
): OpenTaskFacts {
  const newest = history?.rounds[0] ?? null;

  if (!open) {
    return {
      editable: false,
      heldBy: null,
      doneFor: null,
      skippable: false,
      newestUid: newest?.uid ?? null,
      undoable: false,
    };
  }

  // Named rather than merely flagged, so the dead press says whose task it is.
  // A name the roster could not resolve still blocks the press.
  const heldBy = assignedElsewhere(open, myMemberUid)
    ? fullName(open.assignedTo?.name, open.assignedTo?.lastName) || "somebody else"
    : null;

  // A round recorded ahead of schedule holds the next one back, so the press
  // says which round is done instead of refusing a form somebody filled in.
  const doneFor = history ? roundAlreadyDone(open, history.rounds, now, timeZone) : null;

  return {
    editable: canEditTask(open, myMemberUid, myRole),
    heldBy,
    doneFor,
    // A round still ahead cannot be written off: nobody has missed it yet,
    // which is the one thing early completion is allowed for and a skip is not.
    skippable: !doneFor && !heldBy && canSkipRound(open, now, timeZone),
    newestUid: newest?.uid ?? null,
    undoable: newest ? canUndoRound(open, newest, newest.uid ?? null, myMemberUid, myRole) : false,
  };
}

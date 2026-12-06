/**
 * The task board's query in all three of its vocabularies: read out of the URL,
 * written back into it, and translated for the endpoint that answers it.
 *
 * Two of the endpoint's refusals are headed off here. `assignedToUid` with
 * `unassigned` is a 400, so `who` is one field that becomes one or the other;
 * and an absent status is already the board's to-do list, so the default is
 * written as nothing at all rather than as the pair it stands for.
 */

import type { QueryValue } from "@/lib/api/client/client.types";
import {
  PRIORITY_FOR_TOKEN,
  SORT_FOR_TOKEN,
  STATUS_FOR_STATE,
  TASK_PAGE_SIZES,
  TASK_PRIORITIES,
  TASK_SORTS,
  TASK_STATES,
  type BoardHrefs,
  type BoardRequest,
  type FilterAxis,
  type TaskPriorityToken,
  type TaskQuery,
  type TaskSearchParams,
  type TaskSort,
  type TaskState,
  type TaskWho,
} from "@/lib/tasks/filter/filter.types";
import { statusLabel } from "@/lib/tasks/status/status";
import { QUERY_MAX_LENGTH, UID_MAX_LENGTH } from "@/lib/validation/rules/rules";

// The one value `?task=` carries that is not a uid. Safe as a reserved value
// because a task uid is a UUID, the same reasoning the `new` and `join` group
// segments already rest on.
export const NEW_TASK = "new";

// What `?edit=` carries to open the panel on the form rather than the facts.
// A row cannot reach the panel's own state, so the request crosses the
// navigation in the URL, exactly as `?task=new` does.
export const EDIT_TASK = "1";

// What `?undone=` carries, there being one thing to say with it. The line a
// round reports has to cross a navigation, so it travels in the URL as the
// request to edit does.
export const UNDONE_ROUND = "1";

export const DEFAULT_SORT: TaskSort = "due-asc";

// The endpoint's own default, so an untouched board asks for nothing and the
// bare path is what a reader lands on.
export const DEFAULT_PAGE_SIZE = 20;

// What the endpoint answers when no status is sent, so writing it would be
// writing the default: the board opens on the tasks still waiting to be done.
export const DEFAULT_STATES: readonly TaskState[] = ["open"];

// Worded by `statusLabel` off the status each state stands for, so a filter
// and the pill on the task it finds cannot say different things.
export const STATE_OPTIONS: readonly { value: TaskState; label: string }[] = TASK_STATES.map(
  (value) => ({ value, label: statusLabel(STATUS_FOR_STATE[value][0]) }),
);

export const PRIORITY_OPTIONS: readonly { value: TaskPriorityToken; label: string }[] = [
  { value: "high", label: "High" },
  { value: "medium", label: "Medium" },
  { value: "low", label: "Low" },
];

// `short` is what the pill shows, where there is room for one word.
export const SORT_OPTIONS: readonly { value: TaskSort; label: string; short: string }[] = [
  { value: "due-asc", label: "Due soonest", short: "Due" },
  { value: "due-desc", label: "Due latest", short: "Latest" },
  { value: "priority", label: "Highest priority", short: "Priority" },
  { value: "newest", label: "Recently added", short: "Newest" },
  { value: "name", label: "Name A to Z", short: "A to Z" },
];

/** Takes the first value of a search param that may have arrived repeated. */
function one(value: string | string[] | undefined): string {
  return (Array.isArray(value) ? value[0] : value) ?? "";
}

/** Reads a search param as the list of values it may hold. */
function many(value: string | string[] | undefined): string[] {
  if (value === undefined) return [];
  return Array.isArray(value) ? value : [value];
}

/**
 * Reads a search param carrying a uid.
 *
 * @returns Its uid, or null where the URL names none or names something too
 * long to be one, which would earn a 400. A uid nothing answers to is left
 * alone: whatever reads it says what a link naming something gone should do.
 */
function uidParam(value: string): string | null {
  const uid = value.trim();

  return uid && uid.length <= UID_MAX_LENGTH ? uid : null;
}

/**
 * Reads who the board is being narrowed to.
 *
 * @param value The `who` param, which is `me`, `free` or a membership uid.
 */
function whoFrom(value: string): TaskWho {
  if (value === "") return { kind: "anyone" };
  if (value === "me") return { kind: "me" };
  if (value === "free") return { kind: "free" };
  return { kind: "member", memberUid: value };
}

/** Writes a `who` back as the token the URL carries it under. */
function whoToken(who: TaskWho): string | null {
  if (who.kind === "anyone") return null;
  if (who.kind === "member") return who.memberUid;
  return who.kind;
}

/** Whether a status list is the one the endpoint assumes when none is sent. */
function isDefaultStatus(status: readonly TaskState[]): boolean {
  return status.length === 1 && status[0] === "open";
}

/** The membership a `who` names outright, which only one kind does. */
function assignedUid(who: TaskWho): string | null {
  return who.kind === "member" ? who.memberUid : null;
}

/**
 * Narrows a URL's search params into the query the board runs on.
 *
 * @param params What Next handed the page, where every value is caller-chosen.
 * @returns A query with every field present: anything unknown falls back to the
 * widest reading, so a typed URL narrows the board rather than breaking it.
 */
export function taskQuery(params: TaskSearchParams): TaskQuery {
  const askedStates = new Set(many(params.status));
  const states = TASK_STATES.filter((state) => askedStates.has(state));
  const askedPriority = new Set(many(params.priority));
  const page = Number(one(params.page));
  const size = Number(one(params.size));

  return {
    q: one(params.q).trim().slice(0, QUERY_MAX_LENGTH),
    status: states.length === 0 ? DEFAULT_STATES : states,
    who: whoFrom(one(params.who).trim()),
    categoryUid: uidParam(one(params.category)),
    tagUid: uidParam(one(params.tag)),
    priority: TASK_PRIORITIES.filter((token) => askedPriority.has(token)),
    overdue: one(params.overdue) === "1",
    sort: TASK_SORTS.find((known) => known === one(params.sort)) ?? DEFAULT_SORT,
    page: Number.isInteger(page) && page > 1 ? page : 1,
    size: TASK_PAGE_SIZES.find((known) => known === size) ?? DEFAULT_PAGE_SIZE,
  };
}

/**
 * Writes a query back as the URL that reproduces it.
 *
 * @returns Only what is not the default, so an untouched board stays at the
 * group's own path and a copied URL carries nothing it does not need.
 */
export function taskQueryParams(query: TaskQuery): URLSearchParams {
  const params = new URLSearchParams();
  const who = whoToken(query.who);

  if (query.q) params.set("q", query.q);
  if (!isDefaultStatus(query.status)) {
    for (const state of query.status) params.append("status", state);
  }
  if (who) params.set("who", who);
  if (query.categoryUid) params.set("category", query.categoryUid);
  if (query.tagUid) params.set("tag", query.tagUid);
  for (const token of query.priority) params.append("priority", token);
  if (query.overdue) params.set("overdue", "1");
  if (query.sort !== DEFAULT_SORT) params.set("sort", query.sort);
  if (query.page > 1) params.set("page", String(query.page));
  if (query.size !== DEFAULT_PAGE_SIZE) params.set("size", String(query.size));

  return params;
}

/**
 * Turns a query into the parameters `GET /api/groups/{uid}/tasks` takes.
 *
 * @param query The board's query.
 * @param myMemberUid The reader's own membership, which is the only thing that
 * can resolve `who=me`. Without one the filter is dropped rather than guessed.
 * @returns Only what narrows or reorders the board. `assignedToUid` and
 * `unassigned` never both appear: the endpoint refuses that pair with a 400.
 */
export function taskApiQuery(
  query: TaskQuery,
  myMemberUid: string | null,
): Record<string, QueryValue> {
  const params: Record<string, QueryValue> = {};

  if (query.q) params.q = query.q;
  if (!isDefaultStatus(query.status)) {
    params.status = query.status.flatMap((state) => [...STATUS_FOR_STATE[state]]);
  }
  if (query.who.kind === "free") {
    params.unassigned = true;
  } else {
    const memberUid = query.who.kind === "me" ? myMemberUid : assignedUid(query.who);
    if (memberUid) params.assignedToUid = memberUid;
  }
  if (query.categoryUid) params.categoryUid = query.categoryUid;
  if (query.tagUid) params.tagUid = query.tagUid;
  if (query.priority.length > 0) {
    params.priority = query.priority.map((token) => PRIORITY_FOR_TOKEN[token]);
  }
  if (query.overdue) params.overdue = true;
  if (query.sort !== DEFAULT_SORT) params.sort = SORT_FOR_TOKEN[query.sort];
  // Zero-based on the wire, one-based everywhere a reader can see it.
  if (query.page > 1) params.page = query.page - 1;
  if (query.size !== DEFAULT_PAGE_SIZE) params.size = query.size;

  return params;
}

/**
 * Builds the URL that applies one change to the board's query.
 *
 * @param path The board's own path, with no query of its own.
 * @param query The query on screen.
 * @param change The axes being changed.
 * @returns The path plus whatever is not the default. The page returns to the
 * first unless the change is the page itself: narrowing a board while reading
 * page four otherwise lands on a page the shorter result no longer has.
 */
export function boardHref(path: string, query: TaskQuery, change: Partial<TaskQuery>): string {
  const page = change.page ?? 1;
  const params = taskQueryParams({ ...query, ...change, page });

  return params.size === 0 ? path : `${path}?${params}`;
}

/**
 * Builds the URL that takes every filter off the board.
 *
 * @returns The path carrying the search and the page size alone. The search has
 * its own box, where a reader can see it and clear it, and a page size narrows
 * nothing: a press that says "clear filters" must not quietly resize the board.
 */
export function clearFiltersHref(path: string, query: TaskQuery): string {
  const params = taskQueryParams({ ...taskQuery({}), q: query.q, size: query.size });

  return params.size === 0 ? path : `${path}?${params}`;
}

/**
 * Builds the URL that opens one task over the board it is on.
 *
 * @returns The board's own URL with `?task=` added, so the open task is a
 * link somebody can send and the back press closes it.
 */
export function openTaskHref(path: string, query: TaskQuery, taskUid: string): string {
  const params = taskQueryParams(query);
  params.set("task", taskUid);

  return `${path}?${params}`;
}

/**
 * Reads the round `?round=` names.
 *
 * A uid is opaque, so nothing is read into it beyond the bound every other
 * one in the URL carries.
 *
 * @returns Its uid, or null where the parameter is absent or too long to be
 * one. A round that has gone opens the task's own facts rather than an error.
 */
export function roundRef(value: string): string | null {
  return uidParam(value);
}

/**
 * Builds the URL that opens one recorded round of the open task.
 *
 * @param taskHref The task's own link, which already carries `?task=` and
 * whatever narrows the board behind it.
 * @returns That link plus `round=`. A round is read-only, so it lives in the
 * URL where the editor does not: there is nothing half-typed to lose, and a
 * reader can send the round itself.
 */
export function roundHref(taskHref: string, uid: string): string {
  return `${taskHref}&round=${encodeURIComponent(uid)}`;
}

/**
 * Builds the URL that reports a round just taken back.
 *
 * @param taskHref The task's own link, which the round was read beside.
 * @returns That link plus `undone=1`. The press that raised the line is gone
 * by the time it is read: the round's panel has navigated away and the history
 * list remounts on its own count, so neither could hold it.
 */
export function undoneHref(taskHref: string): string {
  return `${taskHref}&undone=${UNDONE_ROUND}`;
}

/**
 * Builds the URL that opens one task with its editor already up.
 *
 * @returns The same link as `openTaskHref` plus `edit=1`. For a press that
 * does not sit inside the panel, which is the only place editing is state.
 */
export function editTaskHref(path: string, query: TaskQuery, taskUid: string): string {
  const params = taskQueryParams(query);
  params.set("task", taskUid);
  params.set("edit", EDIT_TASK);

  return `${path}?${params}`;
}

/**
 * Builds the URL that opens the form for a task that does not exist yet.
 *
 * @param path The screen the press sits on, which is the board only sometimes:
 * the form belongs to the board, so a press elsewhere goes there first.
 * @param search That screen's query string, carried only where it is the
 * board's own, so a filtered board is still filtered when the panel closes.
 * @returns The board's URL with `?task=new` on it. For the chrome, which knows
 * the path and the query but holds no `TaskQuery` of its own to rebuild.
 */
export function addTaskHref(groupUid: string, path: string, search: string): string {
  const board = `/app/groups/${groupUid}`;
  const params = new URLSearchParams(path === board ? search : "");
  params.set("task", NEW_TASK);

  return `${board}?${params}`;
}

/**
 * The query as the hidden fields a GET form has to carry to preserve it.
 *
 * @returns Every axis but the search itself and the page, which a new search
 * starts over from.
 */
export function carriedFields(query: TaskQuery): { name: string; value: string }[] {
  const params = taskQueryParams({ ...query, q: "", page: 1 });

  return [...params.entries()].map(([name, value]) => ({ name, value }));
}

/**
 * Which axes the query is holding something back on.
 *
 * @returns One flag per axis. The trigger counts them and each of the panel's
 * fields reads its own, opening on arrival only where something is picked.
 */
export function appliedAxes(query: TaskQuery): Record<FilterAxis, boolean> {
  return {
    status: !isDefaultStatus(query.status),
    who: query.who.kind !== "anyone",
    category: query.categoryUid !== null,
    tag: query.tagUid !== null,
    priority: query.priority.length > 0,
    overdue: query.overdue,
    sort: query.sort !== DEFAULT_SORT,
  };
}

/**
 * How many axes the filter panel is holding something back on.
 *
 * @returns The count the trigger shows. The search is not one of them: it has
 * its own box on the bar, where the reader can already see it.
 */
export function activeFilterCount(query: TaskQuery): number {
  return Object.values(appliedAxes(query)).filter(Boolean).length;
}

/**
 * Says whether a query hides any task the board could have shown.
 *
 * @returns False for a sort or a page, which move tasks about and remove none,
 * so an empty board under either holds no tasks at all.
 */
export function narrowsBoard(query: TaskQuery): boolean {
  return (
    query.q !== "" ||
    !isDefaultStatus(query.status) ||
    query.who.kind !== "anyone" ||
    query.categoryUid !== null ||
    query.tagUid !== null ||
    query.priority.length > 0 ||
    query.overdue
  );
}

/**
 * Reads everything the URL asks of the panel, the board's own query aside.
 *
 * @returns The task to read, which is empty for one being created: `?task=new`
 * names no task, so nothing is read for it. Plus the round, and whether the
 * editor and the line a round reports were asked for.
 */
export function boardRequest(params: TaskSearchParams): BoardRequest {
  const asking = one(params.task);
  const creating = asking === NEW_TASK;

  return {
    openUid: creating ? "" : asking,
    creating,
    round: roundRef(one(params.round)),
    editing: one(params.edit) === EDIT_TASK,
    undone: one(params.undone) === UNDONE_ROUND,
  };
}

/**
 * Builds the links the panel's own presses hang off.
 *
 * @param openUid The task on screen, where one is open.
 * @returns The board behind it, the task's own link, and the link that reports
 * a round taken back. With no task open the first two are the same place, which
 * is where an empty panel's close press leads.
 */
export function boardHrefs(
  path: string,
  query: TaskQuery,
  openUid: string | undefined,
): BoardHrefs {
  const close = boardHref(path, query, { page: query.page });
  const task = openUid ? openTaskHref(path, query, openUid) : close;

  return { close, task, undone: undoneHref(task) };
}

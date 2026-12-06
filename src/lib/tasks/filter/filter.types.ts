/**
 * The task board's query in the URL's own vocabulary: short lowercase tokens,
 * so a filtered board is a link that reads as a sentence. `taskApiQuery` maps
 * them to the endpoint's enums, which are nothing like them.
 *
 * No `server-only`: the row of controls reads this in the browser.
 */

import type { TaskPriority, TaskStatus } from "@/lib/tasks/tasks/tasks.types";

// Three, not four. `IN_PROGRESS` exists in the column's constraint and nothing
// ever sets it, so "open" is the pair the backend itself calls OPEN.
export const TASK_STATES = ["open", "done", "archived"] as const;

export type TaskState = (typeof TASK_STATES)[number];

export const TASK_PRIORITIES = ["high", "medium", "low"] as const;

export type TaskPriorityToken = (typeof TASK_PRIORITIES)[number];

export const TASK_SORTS = ["due-asc", "due-desc", "priority", "newest", "name"] as const;

export type TaskSort = (typeof TASK_SORTS)[number];

// How many rows a page holds. The endpoint takes 1 to 100 and anything outside
// that is a 400, so the four on offer are also what a typed URL is held to.
export const TASK_PAGE_SIZES = [10, 20, 50, 100] as const;

// Who a task is for. `me` and `free` are the two the board answers without
// naming anybody; anything else is a membership uid typed into the URL.
export type TaskWho =
  { kind: "anyone" } | { kind: "me" } | { kind: "free" } | { kind: "member"; memberUid: string };

export type TaskQuery = {
  // Trimmed and capped, matched against a task's name and description.
  q: string;
  // Never empty: `["open"]` is the default, which is also what the endpoint
  // answers when no status is sent at all.
  status: readonly TaskState[];
  who: TaskWho;
  // Numeric ids, which is how a label is addressed everywhere but its list.
  categoryUid: string | null;
  tagUid: string | null;
  priority: readonly TaskPriorityToken[];
  overdue: boolean;
  sort: TaskSort;
  // One-based, the way a reader counts. The wire counts from zero.
  page: number;
  // Rows a page holds, which is one of `TASK_PAGE_SIZES` and nothing else.
  size: number;
};

export const STATUS_FOR_STATE: Record<TaskState, readonly TaskStatus[]> = {
  open: ["TODO", "IN_PROGRESS"],
  done: ["COMPLETED"],
  archived: ["ARCHIVED"],
};

export const PRIORITY_FOR_TOKEN: Record<TaskPriorityToken, TaskPriority> = {
  high: "HIGH",
  medium: "MEDIUM",
  low: "LOW",
};

export const SORT_FOR_TOKEN: Record<TaskSort, string> = {
  "due-asc": "DUE_ASC",
  "due-desc": "DUE_DESC",
  priority: "PRIORITY_HIGH_FIRST",
  newest: "CREATED_DESC",
  name: "NAME_ASC",
};

// What Next hands a page as `searchParams`, which is caller-controlled: a key
// repeated in the URL arrives as a list, and anything may be missing.
export type TaskSearchParams = Record<string, string | string[] | undefined>;

// The axes the filter panel offers, which is every field it holds plus the
// order. Neither `page` nor `size` is one: they move nothing out of sight.
export type FilterAxis = "status" | "who" | "category" | "tag" | "priority" | "overdue" | "sort";

/** Somebody the board can be narrowed to, in the roster's own order. */
export type WhoChoice = {
  memberUid: string;
  name: string;
  former: boolean;
  // The reader themselves, whom the dropdown offers once as `who=me` rather
  // than a second time under their own name.
  self: boolean;
};

/** A label a filter row names, which is all a control needs of one. */
export type LabelChoice = {
  uid: string;
  name: string;
  // The label's own stored hex, which tints the pill it is named on.
  color?: string;
  // A name from the category icon set. A tag has none, and a category may
  // carry one the set does not hold, which draws the dot instead.
  icon?: string;
};

/** What the URL is asking of the panel, which the board's own query leaves out. */
export type BoardRequest = {
  // The task `?task=` named, or "" where it named none or named `NEW_TASK`,
  // which has nothing to read.
  openUid: string;
  creating: boolean;
  round: string | null;
  editing: boolean;
  undone: boolean;
};

/** The three links a panel hangs off, which differ only by what is open. */
export type BoardHrefs = {
  // The board behind the panel, which the close press goes to.
  close: string;
  // The open task's own link, or the board's where no task is open.
  task: string;
  undone: string;
};

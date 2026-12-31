/**
 * What a recorded round of a task looks like on the wire. Nothing is marked
 * required in the spec, so every field is optional here and narrowed where it
 * is read.
 *
 * The response carries the task's own state after the round, which is what
 * lets a press say what it did without reading the task again.
 */

import type { MemberSummary, TaskStatus } from "@/lib/tasks/tasks/tasks.types";

export const TASK_OUTCOMES = ["DONE", "SKIPPED", "MISSED"] as const;

export type TaskOutcome = (typeof TASK_OUTCOMES)[number];

export type CompleteTaskRequest = {
  // How long it actually took. Left out, the backend snapshots the task's own
  // estimate, so a share is never silently zero for a round nobody timed.
  minutes?: number;
  note?: string;
  // Signed against the task, unlike a task's own picture, which is signed
  // against the group.
  photoUid?: string;
};

// A skipped round carries a note and nothing else: nobody spent the minutes,
// and a picture of work that did not happen would say nothing.
export type SkipRoundRequest = {
  note?: string;
};

export type TaskCompletion = {
  uid?: string;
  taskUid?: string;
  taskName?: string;
  // The task as it is now that the round is recorded: a repeating one is due
  // again, a one-off is COMPLETED.
  taskStatus?: TaskStatus;
  // When the task is next due, on the household's clock, as the task itself
  // carries it: a day, and a time of day only where somebody chose one.
  taskDueDate?: string;
  taskDueTime?: string;
  outcome?: TaskOutcome;
  // The round this was, as the household's own day. A round has no time of
  // day: it is the day it was recorded against, never a moment.
  dueDate?: string;
  dateCompleted?: string;
  dateCreated?: string;
  minutes?: number;
  completionNote?: string;
  completionPhotoUid?: string;
  // Short-lived and signed by the read that answered with it, so it is drawn
  // from rather than stored. Null for a picture that read would not sign.
  photoSignedUrl?: string;
  attributedTo?: MemberSummary;
};

// One page of a task's history on the wire. Cursor-paged rather than numbered,
// a daily task recording a round a day.
export type TaskHistoryPageResponse = {
  items?: TaskCompletion[];
  nextCursor?: string;
  total?: number;
};

export type RoundPage = {
  rounds: TaskCompletion[];
  // Null means this page is the last; a full page is not itself a signal.
  nextCursor: string | null;
  // Every round the task has recorded, pages included, which is the count at
  // the foot of the list.
  total: number;
};

export type RoundPageRequest = {
  cursor: string;
};

export type RoundPageResult = { ok: true; page: RoundPage } | { ok: false; message: string };

// One task's Load more, with the task itself already bound to it.
export type RoundPageLoader = (fields: RoundPageRequest) => Promise<RoundPageResult>;

/**
 * The in-app notification's wire shapes and the page a screen renders. The wire
 * half is all-optional because nothing is marked `required` in `openapi.json`;
 * the normalised half is what `notifications.ts` hands back, so no caller
 * writes `?? []`.
 *
 * No `server-only`: the bell's panel renders these in the browser.
 */

import type { RecurrenceType } from "@/lib/tasks/tasks/tasks.types";

// The snapshot one notification travels with. Every field is optional on the
// wire and most are absent on any given event: the backend guarantees only the
// **uid** side of what an event declares, so a name can be missing while its
// uid is there. Nothing here is re-resolved, which is the point: a row reads as
// things were when it happened.
export type NotificationContext = {
  groupUid?: string;
  groupName?: string;
  // A membership uid, not an account's. Never the reader's own: the backend
  // drops the actor from their own event.
  actorMemberUid?: string;
  actorName?: string;
  taskUid?: string;
  taskName?: string;
  // UTC with no zone marker, so it parses as local if handled naively.
  dueDate?: string;
  recurrenceType?: RecurrenceType;
  // A membership uid. `aboutMe` is what says whether it is the reader's.
  targetMemberUid?: string;
  targetName?: string;
  // The memberships with a stake in a task. Never named in a sentence.
  stakeMemberUids?: string[];
  changedFields?: string[];
  // How many tasks came loose, on `TASK_RELEASED`, which names no single task.
  taskCount?: number;
  deviceName?: string;
  ipAddress?: string;
};

export type NotificationResponse = {
  uid?: string;
  // The catalog's own constant. Deliberately a string rather than a union: an
  // event the backend adds before we have copy for it must read, not crash.
  event?: string;
  context?: NotificationContext;
  isRead?: boolean;
  // UTC with no zone marker. Null until it is read.
  readAt?: string | null;
  dateCreated?: string;
  // An absolute URL built from the backend's own base, which is why nothing
  // here follows it: where to turn a notification off is a path we own.
  settingsUrl?: string;
  // Whether the reader is the person the event is about, resolved and stored by
  // the backend when the row was written, since that is the only moment both
  // membership uids are to hand. False for every account notice.
  aboutMe?: boolean;
};

export type NotificationPageResponse = {
  items?: NotificationResponse[];
  nextCursor?: string | null;
  // The caller's whole unread count, which ignores `unreadOnly`: every page
  // carries it, so a panel keeps the badge honest without a second call.
  unread?: number;
};

export type NotificationPage = {
  items: NotificationResponse[];
  // Null means this page is the last. It is the only thing that answers whether
  // more exists; a full page is not itself a signal.
  nextCursor: string | null;
  unread: number;
};

export type NotificationSummaryResponse = {
  unread?: number;
  // When the newest arrived, read or not. Null for an account with none.
  newestAt?: string | null;
  settingsUrl?: string;
};

export type NotificationSummary = {
  unread: number;
  newestAt: string | null;
};

// What the panel asks the next page for. Nothing names the caller: the subject
// comes off the token.
export type NotificationPageRequest = {
  cursor: string | null;
  // Rides along with the cursor, since a cursor is a position in one narrowed
  // list and the next page has to be read under the same filter.
  unreadOnly?: boolean;
};

// What a Load more press answers with. A refusal is an answer rather than a
// throw, because the panel holding the pages has a failure slot and no boundary
// of its own.
export type NotificationPageResult =
  { ok: true; page: NotificationPage } | { ok: false; message: string };

export type NotificationPageLoader = (
  fields: NotificationPageRequest,
) => Promise<NotificationPageResult>;

export type NotificationQuery = {
  // Opaque, and belongs to one filter: change `unreadOnly` and it must go.
  cursor?: string;
  unreadOnly?: boolean;
  limit?: number;
};

// What marking one read, or all of them, answers with. A refusal is an answer
// rather than a throw, because the panel has a failure slot and no boundary of
// its own.
export type NotificationReadResult = { ok: true } | { ok: false; message: string };

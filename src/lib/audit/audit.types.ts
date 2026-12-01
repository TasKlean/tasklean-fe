/**
 * The audit trail's wire shapes and the page a screen renders. The wire half is
 * all-optional because nothing is marked `required` in `openapi.json`; the
 * normalised half is what `audit.ts` hands back, so no caller writes `?? []`.
 *
 * No `server-only`: a client component renders these.
 */

import type { AuditEntityType } from "@/lib/audit/entity/entity";
import type { AuditFilterType } from "@/lib/audit/filter/filter.types";

export type AuditActor = {
  uid?: string;
  name?: string;
  lastName?: string;
  // Exactly one is ever set: ours is an upload uid read through `/api/image`,
  // Google's a URL. Reading only the URL draws nothing for anyone who uploaded.
  photoUid?: string;
  photoUrl?: string;
};

// One field an update touched. Both values absent means the backend withheld
// them, which is its default: free text, secrets and internal ids are never
// kept in an append-only trail every member of a group can read. One value
// absent means the field was empty on that side of the change.
export type AuditFieldChange = {
  field?: string;
  from?: string | null;
  to?: string | null;
};

export type AuditEntity = {
  type?: string;
  // Null when the thing the entry is about is gone: the trail outlives what it
  // describes, so a ref that resolves to nothing is normal, not a failure.
  ref?: string | null;
  // The name it carries now, so a renamed thing reads as what it is called
  // today. Null for a person, whom the backend leaves unnamed on purpose, and
  // for a target that is wholly gone.
  name?: string | null;
};

export type AuditEntry = {
  uid?: string;
  action?: string;
  // A complete English sentence composed by the backend. Display fallback only:
  // it cannot be localized, and it is not a contract to parse.
  actionMessage?: string;
  entity?: AuditEntity;
  // Absent on anything but a tracked update, and never empty: a save that
  // altered nothing writes no entry at all.
  changedFields?: AuditFieldChange[];
  // Null on entries the public auth endpoints wrote, which have no caller.
  actor?: AuditActor | null;
  // Absent on every row of a group's trail, and on an account row somebody else
  // acted on: the backend sends an address only to the person it belongs to.
  ipAddress?: string;
  // UTC with no zone marker, so it parses as local if handled naively.
  dateCreated?: string;
};

// What a screen could resolve about the thing one entry is about. The entry
// names its own target, so this carries the two things it cannot: a person's
// name, and the person behind a membership.
export type AuditNamedEntity = {
  name: string;
  // The person behind a membership, so a row whose actor is also its subject
  // can say they joined rather than that they added themselves.
  userUid?: string;
};

// Keyed by `nameKey`, which is an entry's entity type and its ref together, so
// a feed resolves a row's name with one lookup and an unresolved ref simply has
// none.
export type AuditNames = Record<string, AuditNamedEntity>;

// One thing of a kind a feed can be pinned to: a task, a category or a tag.
// Read from the list that owns it, since a picker has to offer what a trail's
// rows are about rather than only what is still live.
export type EntityChoice = {
  // The identifier the endpoint pins the feed by, which is that thing's uid.
  ref: string;
  name: string;
  // True for one the group has deleted, which the picker sorts last and heads
  // with a divider, exactly as it does the people who have left.
  former?: boolean;
};

// One member a feed can be pinned to, in the order the roster gave them.
export type MemberChoice = {
  // The membership uid, which is what an entry's `ref` carries for a member.
  ref: string;
  name: string;
  // Whether they have left the group. The roster reaches them because the trail
  // still names them, so a picker says which names those are.
  former: boolean;
};

// One person a feed can be narrowed to the actions of. Shaped like a
// `MemberChoice` and named apart from it on purpose: this ref is a user uid,
// where that one is a membership uid, and the endpoint reads them differently.
export type ActorChoice = {
  ref: string;
  name: string;
  former: boolean;
};

export type AuditPageResponse = {
  items?: AuditEntry[];
  nextCursor?: string | null;
  total?: number;
};

export type AuditPage = {
  entries: AuditEntry[];
  // Null means this page is the last. It is the only thing that answers whether
  // more exists; a full page is not itself a signal.
  nextCursor: string | null;
  // The size of this feed as this caller sees it, narrowing and filter included.
  // A count label only, never a page count.
  total: number;
};

// What the feed asks the next page for: the cursor it holds, and the filter
// that cursor was issued under. Which trail is being read is not in here: that
// is the action's own, bound to it before it reaches the browser.
export type AuditPageRequest = {
  cursor: string | null;
  type?: AuditFilterType;
  ref?: string;
  actor?: string;
  from?: string;
  to?: string;
};

// What a Load more press answers with. A refusal is an answer rather than a
// throw, because the list holding the pages has a failure slot and no boundary
// of its own.
export type AuditPageResult =
  // The names come with the page, because a page the reader scrolls to can hold
  // a membership that arrived after the first read.
  { ok: true; page: AuditPage; names: AuditNames } | { ok: false; message: string };

// One scope's Load more, with everything but the request already bound to it.
export type AuditPageLoader = (fields: AuditPageRequest) => Promise<AuditPageResult>;

export type AuditQuery = {
  entityType?: AuditEntityType;
  // The identifier the rest of the API addresses that entity by, which is its
  // uid, in whichever namespace that kind of thing is numbered.
  entityRef?: string;
  // A user uid. Only a group admin may name anybody but themselves, and the
  // refusal is a 403 carrying no code.
  actorRef?: string;
  // ISO-8601 with an offset, inclusive. The endpoint binds an OffsetDateTime,
  // so a bare local time is a 400.
  dateFrom?: string;
  // The same format, and **exclusive**: a day's own rows need the start of the
  // next one.
  dateTo?: string;
  // Opaque, and belongs to one filter: change the filter and it must be dropped.
  cursor?: string;
  limit?: number;
};

/**
 * The share endpoint's two vocabularies: what it answers with, where no field
 * is declared required, and the shape the rest of the app reads, where the
 * numbers are definite so nothing downstream has to guard them.
 */

import type { MemberSummary } from "@/lib/tasks/tasks/tasks.types";

// One member's work, as the wire carries it.
export type MemberShareResponse = {
  member?: MemberSummary;
  minutes?: number;
  roundsDone?: number;
  former?: boolean;
};

export type TaskStatsResponse = {
  groupUid?: string;
  from?: string;
  to?: string;
  totalMinutes?: number;
  totalRounds?: number;
  members?: MemberShareResponse[];
};

export type MemberShare = {
  member?: MemberSummary;
  // The sum of each round's own snapshot, which falls back to the task's
  // current estimate and then to zero, so a member can have rounds and no
  // minutes at all.
  minutes: number;
  roundsDone: number;
  // The membership has ended. One of these is listed only where they did
  // something in the window, never at zero, so the rows still sum to the total.
  former: boolean;
};

export type TaskStats = {
  totalMinutes: number;
  totalRounds: number;
  // Every active member, busiest first, a member who did nothing included at
  // zero. Never re-sorted here: the order is the backend's own answer.
  members: MemberShare[];
};

// Both ends are instants with an offset, which is what this endpoint binds
// where most of ours take UTC with no marker at all. `dateTo` is exclusive.
export type TaskStatsQuery = {
  dateFrom?: string;
  dateTo?: string;
};

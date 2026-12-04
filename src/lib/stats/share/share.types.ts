/** What the share page draws, worked out from the one read that answers it. */

import type { MemberShare } from "@/lib/stats/stats.types";

export type ShareRow = {
  share: MemberShare;
  // One-based, and shared by rows that did the same: the order inside a tie is
  // the backend's own, which is no reason to call one of them the winner.
  rank: number;
  tied: boolean;
  // Of the window's whole total, the people who have left included, rounded.
  // The visible rows therefore add to less than a hundred wherever somebody
  // has gone, which the block holding them is what explains.
  percent: number;
};

export type ShareTable = {
  // The members who are still here, ranked on the metric asked for.
  rows: ShareRow[];
  // The people who have left, their work preserved but not ranked: a place is
  // about who is keeping the household going now.
  former: readonly MemberShare[];
  // What an even split would be, over the members who are still here.
  fairPercent: number;
};

export const SHARE_TITLE_KINDS = ["minutes", "rounds", "marathon", "quick", "climber"] as const;

export type ShareTitleKind = (typeof SHARE_TITLE_KINDS)[number];

export type ShareTitle = {
  // Which title it is, so the screen can draw its own mark for one without a
  // second copy of the words.
  kind: ShareTitleKind;
  // What the title is for, which is the whole of its name.
  label: string;
  // The membership it was earned by, so a row and the podium can wear it.
  memberUid?: string;
  name: string;
  // The number behind it, so a title is never just flattery.
  detail: string;
};

export type Trend = {
  text: string;
  direction: "up" | "down" | "level";
};

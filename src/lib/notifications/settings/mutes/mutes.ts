/**
 * The draft a group's notification screen edits: which events are silenced
 * there. A switch reads as Notify rather than Mute, matching the account
 * screen where on means you hear about it, so a row that is off is a silence.
 */

import type { ParentState } from "@/lib/notifications/settings/grid/grid";
import type { EventSetting } from "@/lib/notifications/settings/settings.types";

/** Says whether one event is silenced in this group. */
export function isMuted(muted: readonly string[], event: string): boolean {
  return muted.includes(event);
}

/**
 * Turns one event's switch.
 *
 * @param on Whether the reader wants to hear about it, so off is a silence.
 * @returns The silences as they now stand.
 */
export function setMuted(muted: readonly string[], event: string, on: boolean): string[] {
  if (on) return muted.filter((name) => name !== event);

  return isMuted(muted, event) ? [...muted] : [...muted, event];
}

/**
 * Reads a switch standing for several rows.
 *
 * @returns True where every row is heard, false where none is, and mixed where
 * they disagree, which is a checkbox's own indeterminate.
 */
export function sectionState(rows: EventSetting[], muted: readonly string[]): ParentState {
  const heard = rows.filter((row) => !isMuted(muted, row.event)).length;

  if (heard === rows.length) return true;
  if (heard === 0) return false;

  return "mixed";
}

/**
 * Turns every row a switch stands for.
 *
 * @param on Whether the reader wants to hear about them all.
 * @returns The silences as they now stand.
 */
export function setRows(muted: readonly string[], rows: EventSetting[], on: boolean): string[] {
  return rows.reduce<string[]>((held, row) => setMuted(held, row.event, on), [...muted]);
}

/**
 * Says whether the draft still matches what was saved.
 *
 * @returns True where the two hold the same events, whatever order they are in.
 */
export function sameMutes(saved: readonly string[], draft: readonly string[]): boolean {
  if (saved.length !== draft.length) return false;

  return saved.every((event) => draft.includes(event));
}

/**
 * Builds the list a save sends.
 *
 * @returns Every row the reader turned off, in the order the rows arrived,
 * which is the backend's own catalog order.
 */
export function mutedFrom(rows: EventSetting[], heard: readonly string[]): string[] {
  return rows.filter((row) => !heard.includes(row.event)).map((row) => row.event);
}

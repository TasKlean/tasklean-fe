/**
 * The draft the settings screen edits: one resolved pair per event, seeded
 * from what the backend worked out. The switches are two-state, so a save
 * writes every row rather than only what differs, and the channel and entity
 * switches are bulk actions over these rows rather than overrides of their
 * own. That is what keeps the precedence entirely on the backend.
 */

import type {
  EventSetting,
  NotificationChannel,
  NotificationSettingsRequest,
  QuietHours,
} from "@/lib/notifications/settings/settings.types";

// A row standing for many: `true` or `false` where its rows agree, and
// `"mixed"` where they do not, which a parent switch paints as a third state.
export type ParentState = boolean | "mixed";

/** Picks the rows of one section, in the order the backend listed them. */
/**
 * Names the sections a set of rows falls into.
 *
 * @returns Each entity once, in the order the rows arrived, which is the
 * backend's own catalog order. Derived rather than taken from a field, so the
 * account's screen and a group's cannot draw different sections.
 */
export function entitiesOf(events: EventSetting[]): string[] {
  return [...new Set(events.map((row) => row.entity))];
}

export function rowsOf(events: EventSetting[], entity: string): EventSetting[] {
  return events.filter((event) => event.entity === entity);
}

/**
 * Reads what a switch standing for several rows should show.
 *
 * @returns `"mixed"` where they disagree. An empty set reads as off, there
 * being nothing on in it.
 */
export function parentState(rows: EventSetting[], channel: NotificationChannel): ParentState {
  if (rows.length === 0) return false;

  const first = rows[0][channel];
  return rows.every((row) => row[channel] === first) ? first : "mixed";
}

/** What pressing a parent does: a mixed row turns everything on. */
export function nextParent(state: ParentState): boolean {
  return state !== true;
}

/** Inverts one channel of one row. */
export function toggleEvent(
  events: EventSetting[],
  event: string,
  channel: NotificationChannel,
): EventSetting[] {
  return events.map((row) => (row.event === event ? { ...row, [channel]: !row[channel] } : row));
}

/** Sets one channel the same way on every row of one section. */
export function setEntity(
  events: EventSetting[],
  entity: string,
  channel: NotificationChannel,
  on: boolean,
): EventSetting[] {
  return events.map((row) => (row.entity === entity ? { ...row, [channel]: on } : row));
}

/** Sets one channel the same way on every row there is. */
export function setChannel(
  events: EventSetting[],
  channel: NotificationChannel,
  on: boolean,
): EventSetting[] {
  return events.map((row) => ({ ...row, [channel]: on }));
}

/** Whether two drafts would save the same thing. */
export function sameGrid(current: EventSetting[], next: EventSetting[]): boolean {
  if (current.length !== next.length) return false;

  return current.every((row, index) => {
    const other = next[index];
    return row.event === other.event && row.email === other.email && row.push === other.push;
  });
}

/**
 * Builds the save body from what a group of checkboxes submitted.
 *
 * @param events Every row the screen drew, carried as its own field. A box
 * that is off submits nothing, so a row off in both columns appears in neither
 * list: without this the body would leave it out, and the backend would fall
 * back to the catalog's default and quietly turn it back on.
 * @param checked The names ticked, one list per column.
 * @param quietHours Read back unchanged. The endpoint sets both from the
 * request, so omitting them clears what is stored, and it refuses one without
 * the other.
 */
export function requestFrom(
  events: string[],
  checked: Record<NotificationChannel, string[]>,
  quietHours: QuietHours,
): NotificationSettingsRequest {
  return {
    events: events.map((event) => ({
      event,
      email: checked.email.includes(event),
      push: checked.push.includes(event),
    })),
    quietHoursStart: quietHours.start,
    quietHoursEnd: quietHours.end,
  };
}

/**
 * Builds the body that puts every row back to the catalog's own defaults.
 *
 * @returns The same shape with no rows at all, which the backend stores as
 * nothing: "never configured" and "set back to the defaults" are one state.
 */
export function resetRequest(quietHours: QuietHours): NotificationSettingsRequest {
  return { events: [], quietHoursStart: quietHours.start, quietHoursEnd: quietHours.end };
}

/**
 * Counts the rows a channel is on for.
 *
 * @returns How many of the rows on screen would reach the reader that way,
 * which is what the pair over everything is counted by.
 */
export function countOn(rows: EventSetting[], channel: NotificationChannel): number {
  return rows.filter((row) => row[channel]).length;
}

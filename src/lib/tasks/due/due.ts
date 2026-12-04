/**
 * How a task's due date reads on the board. The nearest days are named rather
 * than dated, because "Due today" is what a reader acts on and a date is what
 * they then have to work out. A clock time is part of the answer wherever
 * somebody typed one: a task due at 19:00 is a different thing from one due
 * by the end of the day.
 *
 * Zone-aware and takes its zone, like everything in `time/day`: the server
 * renders this and the browser hydrates it, so a second opinion would make the
 * two disagree.
 */

import { dueFields } from "@/lib/tasks/write/write";
import { parseApiDateOrNull } from "@/lib/time/api-date/api-date";
import { dayKey, longDate, numericDate, shiftDays, shortDate } from "@/lib/time/day/day";
import type { Task } from "@/lib/tasks/tasks/tasks.types";

// How a due date is painted. `overdue` is the only one that alarms; `soon` is
// today or tomorrow, which is a nudge rather than a warning.
export type DueTone = "overdue" | "soon" | "later";

export type DueLabel = {
  text: string;
  tone: DueTone;
  // What the bubble over it says, and what a reader hears in place of digits
  // they cannot see: whatever the text itself does not say.
  title: string;
};

// What the bubble on a card says where the words already carry the whole date
// and there is no time to add: the axis, as every other pill names its own.
const AXIS = "Due date";

/**
 * The clock time somebody typed, or nothing where they typed none.
 *
 * @returns The time of day, or null for the end of a day, which is what a
 * date with no time is stored as. `dueFields` is the one place that reads it
 * back as blank, so the form and the board cannot disagree about whether a
 * task has a time at all.
 */
function dueClock(due: Date, timeZone: string): string | null {
  return dueFields(due, timeZone).time || null;
}

/**
 * Words a task's next due date.
 *
 * @param task The task, whose `overdue` is the backend's own verdict against
 * its clock: it is trusted rather than recomputed, so one slow render cannot
 * disagree with the row beside it.
 * @param now What counts as today, passed down so a whole board agrees.
 * @param timeZone The reader's zone.
 * @returns The label, or null for a task with no due date, which is a task
 * nobody has put a date on rather than one that is late. A named day carries
 * what it is not saying in brackets, because the panel draws this with no
 * bubble to put the date in and "Overdue" alone never said when.
 */
export function dueLabel(task: Task, now: Date, timeZone: string): DueLabel | null {
  const due = parseApiDateOrNull(task.nextDueDate);
  if (!due) return null;

  const title = shortDate(due, timeZone);
  const clock = dueClock(due, timeZone);
  const when = clock ? `${title}, ${clock}` : title;
  const key = dayKey(due, timeZone);
  const today = dayKey(now, timeZone);

  if (task.overdue) return { text: `Overdue (${when})`, tone: "overdue", title };
  // Today needs no date in its brackets, the day being the word itself.
  if (key === today) {
    return { text: clock ? `Due today (${clock})` : "Due today", tone: "soon", title };
  }
  if (key === shiftDays(today, 1)) {
    return { text: `Due tomorrow (${when})`, tone: "soon", title };
  }

  return { text: `Due ${when}`, tone: "later", title };
}

/** Names the nearest two days, which a date makes a reader work out. */
function nearDay(key: string, today: string): string | null {
  if (key === today) return "Today";
  if (key === shiftDays(today, 1)) return "Tomorrow";

  return null;
}

/**
 * Dates a task with its month spelled out, for a card, which has the width
 * for it and draws it as words rather than in a pill.
 *
 * @returns Today or Tomorrow where it is one of those, with the time beside
 * the word, the date spelled out otherwise, with the tone to colour it and
 * whatever the words do not say as the title: the colour is never the only
 * thing saying a task is late. A task that is already late keeps its date,
 * which is how late it is.
 */
export function dueSpelled(task: Task, now: Date, timeZone: string): DueLabel | null {
  const due = parseApiDateOrNull(task.nextDueDate);
  const label = dueLabel(task, now, timeZone);

  if (!due || !label) return null;

  const spelled = longDate(due, now, timeZone);
  const clock = dueClock(due, timeZone);
  const near = task.overdue ? null : nearDay(dayKey(due, timeZone), dayKey(now, timeZone));

  if (near) {
    return { text: clock ? `${near}, ${clock}` : near, tone: label.tone, title: spelled };
  }

  // The words are the whole date already, so the bubble only earns its place
  // where there is a time it does not say, or a state the colour alone does.
  const title = label.tone === "later" && !clock ? AXIS : label.text;

  return { text: spelled, tone: label.tone, title };
}

/**
 * Dates a task in digits, for the column at the head of a row.
 *
 * @returns The same tone the worded label carries, so the numbers alone still
 * say a task is late, and that wording as the title: a date in a column this
 * narrow cannot also say "tomorrow". A task due today shows the time instead,
 * where it has one: today's date is the one thing a reader already knows.
 */
export function dueDigits(task: Task, now: Date, timeZone: string): DueLabel | null {
  const due = parseApiDateOrNull(task.nextDueDate);
  const label = dueLabel(task, now, timeZone);

  if (!due || !label) return null;

  const clock = dueClock(due, timeZone);

  if (clock && dayKey(due, timeZone) === dayKey(now, timeZone)) {
    return { text: clock, tone: label.tone, title: label.text };
  }

  return { text: numericDate(due, now, timeZone), tone: label.tone, title: label.text };
}

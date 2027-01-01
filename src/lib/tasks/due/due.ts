/**
 * How a task's due date reads on the board. The nearest days are named rather
 * than dated, because "Due today" is what a reader acts on and a date is what
 * they then have to work out. A clock time is part of the answer wherever
 * somebody typed one: a task due at 19:00 is a different thing from one due
 * by the end of the day.
 *
 * Two clocks, and which one is drawn depends on what is stored. A day with a
 * time is a moment on the household's clock, so it is shown on the reader's
 * own. A day with no time is not a moment, so it stays the household's day and
 * is named against the household's today, which is the same calendar the
 * backend judges it late on.
 *
 * Both zones are taken, never read, like everything in `time/day`: the server
 * renders this and the browser hydrates it, so a second opinion would make the
 * two disagree.
 */

import { dueCalendar, readDue } from "@/lib/tasks/due/moment/moment";
import {
  longDate,
  longDay,
  numericDate,
  numericDay,
  shiftDays,
  shortDate,
  shortDay,
} from "@/lib/time/day/day";
import type { DueCalendar } from "@/lib/tasks/due/moment/moment";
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
  // Whether the date names a year, which only a row's fixed column cares
  // about: `30/12/26` is wider than the slot at the size the rest are drawn at.
  year: boolean;
};

// A due date already put on the calendar it is drawn on, with that calendar's
// own today beside it: the two are compared, so they must come from one zone.
type DueFrame = DueCalendar & {
  short: string;
  long: string;
  numeric: string;
};

// What the bubble on a card says where the words already carry the whole date
// and there is no time to add: the axis, as every other pill names its own.
const AXIS = "Due date";

/**
 * Puts a task's due date on whichever calendar it is read on.
 *
 * @param now What counts as today, passed down so a whole board agrees.
 * @param groupZone The household's clock, which the stored pair is written on.
 * @param readerZone The reader's own clock, which a moment is shown in.
 * @returns The frame, or null for a task with no due date, which is a task
 * nobody has dated rather than one that is late.
 */
function frameDue(task: Task, now: Date, groupZone: string, readerZone: string): DueFrame | null {
  const reading = readDue(task.dueDate, task.dueTime, groupZone);
  const on = dueCalendar(reading, now, groupZone, readerZone);

  if (!on) return null;

  if (!on.at) {
    return {
      ...on,
      short: shortDay(on.key),
      long: longDay(on.key, on.today),
      numeric: numericDay(on.key, on.today),
    };
  }

  return {
    ...on,
    short: shortDate(on.at, readerZone),
    long: longDate(on.at, now, readerZone),
    numeric: numericDate(on.at, now, readerZone),
  };
}

/**
 * Words a framed due date.
 *
 * @param overdue The backend's own verdict against its clock: it is trusted
 * rather than recomputed, so one slow render cannot disagree with the row
 * beside it, and a task due sometime that day goes red at the end of that day
 * without us working out what that moment is.
 * @returns The label. A named day carries what it is not saying in brackets,
 * because the panel draws this with no bubble to put the date in and
 * "Overdue" alone never said when.
 */
function labelFrom(frame: DueFrame, overdue: boolean): DueLabel {
  const title = frame.short;
  const when = frame.clock ? `${title}, ${frame.clock}` : title;
  // The one condition every formatter here appends a year on, read once so a
  // label and the digits beside it cannot disagree about carrying one.
  const rest = { title, year: frame.key.slice(0, 4) !== frame.today.slice(0, 4) };

  if (overdue) return { text: `Overdue (${when})`, tone: "overdue", ...rest };

  // Today needs no date in its brackets, the day being the word itself.
  if (frame.key === frame.today) {
    return {
      text: frame.clock ? `Due today (${frame.clock})` : "Due today",
      tone: "soon",
      ...rest,
    };
  }

  if (frame.key === shiftDays(frame.today, 1)) {
    return { text: `Due tomorrow (${when})`, tone: "soon", ...rest };
  }

  return { text: `Due ${when}`, tone: "later", ...rest };
}

/**
 * Words a task's next due date.
 *
 * @returns The label, or null for a task with no due date.
 */
export function dueLabel(
  task: Task,
  now: Date,
  groupZone: string,
  readerZone: string,
): DueLabel | null {
  const frame = frameDue(task, now, groupZone, readerZone);

  return frame ? labelFrom(frame, task.overdue === true) : null;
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
export function dueSpelled(
  task: Task,
  now: Date,
  groupZone: string,
  readerZone: string,
): DueLabel | null {
  const frame = frameDue(task, now, groupZone, readerZone);

  if (!frame) return null;

  const label = labelFrom(frame, task.overdue === true);
  const near = task.overdue ? null : nearDay(frame.key, frame.today);

  if (near) {
    return {
      text: frame.clock ? `${near}, ${frame.clock}` : near,
      tone: label.tone,
      title: frame.long,
      year: label.year,
    };
  }

  // The words are the whole date already, so the bubble only earns its place
  // where there is a time it does not say, or a state the colour alone does.
  const title = label.tone === "later" && !frame.clock ? AXIS : label.text;

  return { text: frame.long, tone: label.tone, title, year: label.year };
}

/**
 * Dates a task in digits, for the column at the head of a row.
 *
 * @returns The same tone the worded label carries, so the numbers alone still
 * say a task is late, and that wording as the title: a date in a column this
 * narrow cannot also say "tomorrow". A task due today shows the time instead,
 * where it has one: today's date is the one thing a reader already knows.
 */
export function dueDigits(
  task: Task,
  now: Date,
  groupZone: string,
  readerZone: string,
): DueLabel | null {
  const frame = frameDue(task, now, groupZone, readerZone);

  if (!frame) return null;

  const label = labelFrom(frame, task.overdue === true);

  if (frame.clock && frame.key === frame.today) {
    return { text: frame.clock, tone: label.tone, title: label.text, year: label.year };
  }

  return { text: frame.numeric, tone: label.tone, title: label.text, year: label.year };
}

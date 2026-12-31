/**
 * The two halves of a due date and the one moment they stand for.
 *
 * A day carrying a time of day is a real instant on the household's clock, so
 * it is drawn in the reader's own zone like every other timestamp. A day with
 * no time is not a moment and never becomes one: converting it would move the
 * date itself for a reader ahead of the household, who would read the
 * household's 20 Nov as the 21st.
 */

import { clockTime } from "@/lib/time/clock/clock";
import { dayKey, instantOn, isDayKey, timeOfDay } from "@/lib/time/day/day";

export type DueReading =
  // No due date at all, which is a task nobody has dated rather than a late one.
  | { kind: "none" }
  // A day on the household's clock, with no moment inside it to convert.
  | { kind: "day"; day: string }
  // A real instant, read on whichever clock is drawing it.
  | { kind: "moment"; at: Date };

export type DueCalendar = {
  // Both day keys, and both on whichever clock the date is read on: the
  // reader's for a moment, the household's for a day that has no time.
  key: string;
  today: string;
  // The time of day, or null for a task due sometime that day.
  clock: string | null;
  // The moment, or null where there is none to format in a zone.
  at: Date | null;
};

/**
 * Reads a stored due date as whichever of the three things it is.
 *
 * @param dueDate The day, on the household's clock, as `YYYY-MM-DD`.
 * @param dueTime The time of day on that clock, if somebody chose one.
 * @param groupZone The household's own zone, which the pair is written on.
 * @returns The reading. A malformed time falls back to the day alone rather
 * than dropping the date with it: the day is still true.
 */
export function readDue(
  dueDate: string | undefined,
  dueTime: string | undefined,
  groupZone: string,
): DueReading {
  if (!dueDate || !isDayKey(dueDate)) return { kind: "none" };

  const clock = clockTime(dueTime);

  if (!clock) return { kind: "day", day: dueDate };

  return { kind: "moment", at: instantOn(dueDate, clock, groupZone) };
}

/**
 * Which calendar a due date is read on, and what today is on that same one.
 *
 * The two are compared, so both come from one zone or neither means anything.
 * A moment is read on the reader's clock; a day with no time stays on the
 * household's, which is the calendar the backend judges it late on too.
 *
 * @param reading What the stored pair is, already read.
 * @param now What counts as today, passed down so a whole board agrees.
 * @param groupZone The household's own clock.
 * @param readerZone The reader's own clock.
 * @returns The day, that calendar's today, the time of day where there is
 * one, and the instant for anything that needs to format it. Null for a task
 * with no due date.
 */
export function dueCalendar(
  reading: DueReading,
  now: Date,
  groupZone: string,
  readerZone: string,
): DueCalendar | null {
  if (reading.kind === "none") return null;

  if (reading.kind === "day") {
    return { key: reading.day, today: dayKey(now, groupZone), clock: null, at: null };
  }

  return {
    key: dayKey(reading.at, readerZone),
    today: dayKey(now, readerZone),
    clock: timeOfDay(reading.at, readerZone),
    at: reading.at,
  };
}

/**
 * Turns one instant into the civil pair the endpoint stores.
 *
 * @param at The moment the task is due, however it was arrived at.
 * @param groupZone The household's own zone, whose wall clock is what is
 * stored: a reader typing 11:00 in Denver saves 19:00 in Ljubljana.
 * @returns The day and the time of day, both as the wire writes them.
 */
export function civilDue(at: Date, groupZone: string): { dueDate: string; dueTime: string } {
  return { dueDate: dayKey(at, groupZone), dueTime: timeOfDay(at, groupZone) };
}

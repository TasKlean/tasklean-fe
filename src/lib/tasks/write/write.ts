/**
 * Turns the task a form posted into the body the task endpoints take.
 *
 * The due date is where the work is. The endpoint stores a calendar day and an
 * optional time of day on the household's clock, where the form holds the pair
 * a reader typed on their own. A time makes the pair a moment, so it converts
 * between the two clocks; a day without one is a day everywhere and converts
 * nowhere. Both zones are passed in, never read, so the server's render and
 * the browser's hydration cannot disagree.
 */

import { civilDue, readDue } from "@/lib/tasks/due/moment/moment";
import type { DueReading } from "@/lib/tasks/due/moment/moment";
import type { Task, TaskWriteRequest } from "@/lib/tasks/tasks/tasks.types";
import { dayKey, instantOn, timeOfDay } from "@/lib/time/day/day";
import type { TaskFields, TaskValues } from "@/lib/validation/forms/task.schema/task.schema";

/**
 * The due date's two halves, as the endpoint stores them.
 *
 * @param fields The task as the form posted it, already parsed.
 * @param readerZone The zone the reader typed the pair in.
 * @param groupZone The household's own zone, which is what is stored.
 * @returns The day and, for a task somebody gave a time, the time of day on
 * the household's clock. A time with no day is dropped rather than sent: the
 * endpoint refuses the pair, and the schema has already reported it.
 */
function dueHalves(
  fields: TaskFields,
  readerZone: string,
  groupZone: string,
): Pick<TaskWriteRequest, "dueDate" | "dueTime"> {
  if (!fields.dueDate) return {};
  if (!fields.dueTime) return { dueDate: fields.dueDate };

  return civilDue(instantOn(fields.dueDate, fields.dueTime, readerZone), groupZone);
}

/**
 * Builds the request body for a create or a save.
 *
 * @param fields The task as the form posted it, already parsed.
 * @param readerZone The zone the reader typed the due date in.
 * @param groupZone The household's own zone, which the due date is stored on.
 * @returns Every field the task will then have. Anything the reader left
 * empty is absent, which is how the endpoint is told to clear it.
 */
export function taskWriteRequest(
  fields: TaskFields,
  readerZone: string,
  groupZone: string,
): TaskWriteRequest {
  return {
    name: fields.name,
    priority: fields.priority,
    description: fields.description,
    categoryUid: fields.categoryUid,
    tagNames: fields.tagNames,
    assignedToUid: fields.assignedToUid,
    defaultAssigneeUid: fields.defaultAssigneeUid,
    ...dueHalves(fields, readerZone, groupZone),
    recurrenceType: fields.recurrenceType,
    requiresPhotoProof: fields.requiresPhotoProof,
    estimatedTimeMinutes: fields.estimatedTimeMinutes,
    photoUid: fields.photoUid,
  };
}

/**
 * Puts a stored due date back into the two fields a form holds.
 *
 * @param reading What the stored pair is, already read.
 * @param readerZone The zone a moment is shown in, which is the reader's.
 * @returns The day and the clock time to fill the form with. A task due
 * sometime that day keeps the household's own day and no time, there being no
 * moment to move onto the reader's clock.
 */
export function dueFields(reading: DueReading, readerZone: string): { date: string; time: string } {
  if (reading.kind === "none") return { date: "", time: "" };
  if (reading.kind === "day") return { date: reading.day, time: "" };

  return { date: dayKey(reading.at, readerZone), time: timeOfDay(reading.at, readerZone) };
}

/**
 * Fills the form from a task, or empties it for one that does not exist yet.
 *
 * @param task The task being edited, or null while creating one.
 * @param groupZone The household's own zone, which the stored pair is on.
 * @param readerZone The reader's own zone, which a moment is shown in.
 * @returns Every field as a string the form can hold, which is why a missing
 * number is `""` rather than absent: a control with nothing in it is empty, not
 * unset.
 */
export function taskValues(task: Task | null, groupZone: string, readerZone: string): TaskValues {
  const due = dueFields(readDue(task?.dueDate, task?.dueTime, groupZone), readerZone);

  return {
    name: task?.name ?? "",
    description: task?.description ?? "",
    priority: task?.priority ?? "",
    categoryUid: task?.categoryUid ?? "",
    tagNames: (task?.tags ?? []).flatMap((tag) => (tag.name ? [tag.name] : [])),
    assignedToUid: task?.assignedTo?.memberUid ?? "",
    defaultAssigneeUid: task?.defaultAssignee?.memberUid ?? "",
    dueDate: due.date,
    dueTime: due.time,
    recurrenceType: task?.recurrenceType ?? "",
    estimatedTimeMinutes: task?.estimatedTimeMinutes ? String(task.estimatedTimeMinutes) : "",
    requiresPhotoProof: task?.requiresPhotoProof ?? false,
  };
}

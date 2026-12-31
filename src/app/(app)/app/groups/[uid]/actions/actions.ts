/**
 * The board's own presses: creating a task, saving one, what becomes of a
 * round of it, retiring it, taking it, deleting it, and the layout, which is a
 * cookie and so can only be written from an action or a Route Handler.
 *
 * Neither write redirects. The panel's hrefs carry the board's filter and only
 * the form holds them, so it navigates back to the saved task itself; an
 * action redirecting would either lose the filter or take a path from the
 * request, which is an open redirect waiting to happen.
 */

"use server";

import { revalidatePath } from "next/cache";
import { actionFailureMessage } from "@/lib/api/action-failure/action-failure";
import { pageFailureMessage } from "@/lib/api/page-failure/page-failure";
import { getGroup } from "@/lib/groups/groups";
import { labelNameTakenMessage } from "@/lib/labels/refusals/refusals";
import { createTag } from "@/lib/labels/tags/tags";
import {
  completeTask,
  getTaskHistory,
  skipRound,
  undoRound,
} from "@/lib/tasks/completions/completions";
import { recordedLine } from "@/lib/tasks/completions/completions.helpers";
import type { RoundPageResult } from "@/lib/tasks/completions/completions.types";
import {
  claimRefusalMessage,
  completionRefusalMessage,
  nudgeRefusalMessage,
  taskFieldRefusal,
  taskRefusalMessage,
  undoRefusalMessage,
} from "@/lib/tasks/refusals/refusals";
import {
  archiveTask,
  claimTask,
  createTask,
  deleteTask,
  nudgeTask,
  updateTask,
} from "@/lib/tasks/tasks/tasks";
import { asBoardView, writeBoardView } from "@/lib/tasks/view/view";
import { taskWriteRequest } from "@/lib/tasks/write/write";
import { readTimeZone } from "@/lib/time/zone/zone-cookie";
import {
  parseCompleteTask,
  type CompleteTaskErrors,
} from "@/lib/validation/forms/complete-task.schema/complete-task.schema";
import { parseRoundPage } from "@/lib/validation/forms/round-page.schema/round-page.schema";
import {
  parseSkipRound,
  type SkipRoundErrors,
} from "@/lib/validation/forms/skip-round.schema/skip-round.schema";
import { parseCreateTag } from "@/lib/validation/forms/tag.schema/tag.schema";
import { parseUndoRound } from "@/lib/validation/forms/undo-round.schema/undo-round.schema";
import {
  echoTask,
  parseCreateTaskTarget,
  parseEditTaskTarget,
  parseTask,
  type TaskErrors,
  type TaskValues,
} from "@/lib/validation/forms/task.schema/task.schema";

export type TaskPressState = {
  error: string | null;
};

export type CompleteTaskState = {
  error: string | null;
  // What to say once the round is in, which is where the task goes next.
  done: string | null;
  fieldErrors?: CompleteTaskErrors;
};

export type SkipRoundState = {
  error: string | null;
  // What to say once the skip is in, which is where the task goes next.
  done: string | null;
  fieldErrors?: SkipRoundErrors;
};

export type NewTagState = {
  // The name to attach, which is the stored one rather than what was typed.
  name: string | null;
  error: string | null;
};

export type TaskFormState = {
  error: string | null;
  // The task the write ended at, which is what the form navigates to.
  savedUid: string | null;
  fieldErrors?: TaskErrors;
  // Echoed so a submit without JavaScript keeps what was typed.
  values?: TaskValues;
};

/**
 * Remembers how the reader wants a board laid out.
 *
 * @param formData The pressed pill, whose submit button carries the view.
 * @returns Nothing: the pills render from the cookie, which the revalidation
 * below makes the next render read.
 */
export async function setBoardViewAction(formData: FormData): Promise<void> {
  const asked = formData.get("view");
  await writeBoardView(asBoardView(typeof asked === "string" ? asked : undefined));

  // Every board, not just this group's: the preference follows the reader, so
  // a cached render of another group would otherwise keep the old layout.
  revalidatePath("/app/groups", "layout");
}

/**
 * Reads the task a write posted.
 *
 * @returns The fields, or the state that reports what is wrong with them. Tags
 * are read with `getAll`: the name repeats, where `fromEntries` keeps the last.
 */
function askedTask(formData: FormData) {
  const tagNames = formData.getAll("tagNames").map(String);
  const asked = Object.fromEntries(formData);

  return {
    parsed: parseTask({ ...asked, tagNames }),
    values: echoTask(asked, tagNames),
  };
}

/**
 * Re-renders the board.
 *
 * Page scope rather than `"layout"`: the rail counts members, not tasks, so a
 * write here changes nothing the shell or a sibling section draws. Layout scope
 * would throw away every nested group route and have the router refetch them.
 */
function revalidateBoard(groupUid: string): void {
  revalidatePath(`/app/groups/${groupUid}`);
}

/**
 * Adds a task to a group.
 *
 * @param formData The form, carrying the group it belongs to.
 * @returns The new task's uid on success, so the panel can open it.
 */
export async function createTaskAction(
  _previous: TaskFormState,
  formData: FormData,
): Promise<TaskFormState> {
  const asked = Object.fromEntries(formData);
  const target = parseCreateTaskTarget(asked);
  const { parsed, values } = askedTask(formData);

  if (!target.ok) return { error: "That group could not be found.", savedUid: null, values };
  if (!parsed.ok) {
    return { error: null, savedUid: null, fieldErrors: parsed.errors, values };
  }

  const { groupUid } = target.values;

  try {
    const timeZone = await readTimeZone();
    const groupZone = await groupClock(groupUid, timeZone);
    const task = await createTask({
      groupUid,
      ...taskWriteRequest(parsed.values, timeZone, groupZone),
    });

    revalidateBoard(groupUid);
    return { error: null, savedUid: task.uid ?? null };
  } catch (error) {
    const fieldErrors = taskFieldRefusal(error);

    if (fieldErrors) return { error: null, savedUid: null, fieldErrors, values };

    return { error: actionFailureMessage(error), savedUid: null, values };
  }
}

/**
 * The household's own clock, which a due date is stored on.
 *
 * An action never sees the route's params, so the group is read rather than
 * threaded; `getGroup` is `cache()`d, so a save costs one read of it.
 *
 * @param groupUid The group the task belongs to.
 * @param readerZone What to fall back to.
 * @returns The household's zone, or the reader's own where the group would
 * not load or carried none, which is what the board draws with: every group
 * is backfilled, so an absent zone is a broken response rather than a
 * household nobody has set.
 */
async function groupClock(groupUid: string, readerZone: string): Promise<string> {
  try {
    const group = await getGroup(groupUid);

    return group.timeZone ?? readerZone;
  } catch {
    return readerZone;
  }
}

/**
 * Saves a task as it will then be.
 *
 * @param formData The form, carrying the task's own uid and its group's.
 * @returns The task's uid on success, so the panel returns to reading it.
 */
export async function updateTaskAction(
  _previous: TaskFormState,
  formData: FormData,
): Promise<TaskFormState> {
  const target = parseEditTaskTarget(Object.fromEntries(formData));
  const { parsed, values } = askedTask(formData);

  if (!target.ok) return { error: "That task could not be found.", savedUid: null, values };
  if (!parsed.ok) {
    return { error: null, savedUid: null, fieldErrors: parsed.errors, values };
  }

  const { groupUid, taskUid } = target.values;

  try {
    const timeZone = await readTimeZone();
    const groupZone = await groupClock(groupUid, timeZone);

    await updateTask(taskUid, taskWriteRequest(parsed.values, timeZone, groupZone));

    revalidateBoard(groupUid);
    return { error: null, savedUid: taskUid };
  } catch (error) {
    const fieldErrors = taskFieldRefusal(error);

    if (fieldErrors) return { error: null, savedUid: null, fieldErrors, values };

    return {
      error: taskRefusalMessage(error) ?? actionFailureMessage(error),
      savedUid: null,
      values,
    };
  }
}

/**
 * Deletes one task for good.
 *
 * @returns The refusal to show in the footer, or null once it is gone, which
 * is the panel's cue to close.
 */
export async function deleteTaskAction(groupUid: string, taskUid: string): Promise<TaskPressState> {
  const target = parseEditTaskTarget({ groupUid, taskUid });

  if (!target.ok) return { error: "That task could not be found." };

  try {
    await deleteTask(target.values.taskUid);
  } catch (error) {
    return { error: taskRefusalMessage(error) ?? actionFailureMessage(error) };
  }

  revalidateBoard(target.values.groupUid);
  return { error: null };
}

/**
 * Records a round of a task as done.
 *
 * @param formData The task and its group, and what the round took: minutes,
 * a note and proof, each of which the simple press leaves out entirely.
 * @returns The line naming what happened, or the refusal to show in its place.
 */
export async function completeTaskAction(
  _previous: CompleteTaskState,
  formData: FormData,
): Promise<CompleteTaskState> {
  const asked = Object.fromEntries(formData);
  const target = parseEditTaskTarget(asked);

  if (!target.ok) return { error: "That task could not be found.", done: null };

  const parsed = parseCompleteTask(asked);

  if (!parsed.ok) return { error: null, done: null, fieldErrors: parsed.errors };

  const { groupUid, taskUid } = target.values;

  try {
    const recorded = await completeTask(taskUid, parsed.values);
    const timeZone = await readTimeZone();
    const groupZone = await groupClock(groupUid, timeZone);

    revalidateBoard(groupUid);
    return { error: null, done: recordedLine(recorded, new Date(), groupZone, timeZone) };
  } catch (error) {
    return { error: completionRefusalMessage(error) ?? actionFailureMessage(error), done: null };
  }
}

/**
 * Records a round as skipped: it came round and nobody did it.
 *
 * @returns The line saying where the task goes next, or the refusal. The
 * endpoint takes no skip of a round still ahead, which the view that posts
 * this is not offered for, so that refusal is the backstop rather than the
 * gate.
 */
export async function skipRoundAction(
  _previous: SkipRoundState,
  formData: FormData,
): Promise<SkipRoundState> {
  const asked = Object.fromEntries(formData);
  const target = parseEditTaskTarget(asked);

  if (!target.ok) return { error: "That task could not be found.", done: null };

  const parsed = parseSkipRound(asked);

  if (!parsed.ok) return { error: null, done: null, fieldErrors: parsed.errors };

  const { groupUid, taskUid } = target.values;

  try {
    const recorded = await skipRound(taskUid, parsed.values);
    const timeZone = await readTimeZone();
    const groupZone = await groupClock(groupUid, timeZone);

    revalidateBoard(groupUid);
    return { error: null, done: recordedLine(recorded, new Date(), groupZone, timeZone) };
  } catch (error) {
    return { error: completionRefusalMessage(error) ?? actionFailureMessage(error), done: null };
  }
}

/**
 * Retires a task the household has stopped doing, which nothing undoes.
 *
 * @returns The refusal, or nothing at all: the board is revalidated, so the
 * task leaves it under the default filter and the panel redraws as archived.
 */
export async function archiveTaskAction(
  groupUid: string,
  taskUid: string,
): Promise<TaskPressState> {
  const target = parseEditTaskTarget({ groupUid, taskUid });

  if (!target.ok) return { error: "That task could not be found." };

  try {
    await archiveTask(target.values.taskUid);
  } catch (error) {
    return { error: taskRefusalMessage(error) ?? actionFailureMessage(error) };
  }

  revalidateBoard(target.values.groupUid);
  return { error: null };
}

/**
 * Takes one recorded round back.
 *
 * @param groupUid The group whose board is redrawn, the undo putting the task
 * back to `TODO` and onto it.
 * @param roundUid The round itself, which is what the endpoint addresses.
 * @returns The refusal, or nothing at all. Like every other press here it
 * does not redirect: the hrefs carrying the board's filter live in the panel,
 * so the press navigates itself.
 */
export async function undoRoundAction(groupUid: string, roundUid: string): Promise<TaskPressState> {
  const target = parseUndoRound({ groupUid, roundUid });

  if (!target.ok) return { error: "That round could not be found." };

  try {
    await undoRound(target.values.roundUid);
  } catch (error) {
    return { error: undoRefusalMessage(error) ?? actionFailureMessage(error) };
  }

  revalidateBoard(target.values.groupUid);
  return { error: null };
}

/**
 * Takes a task nobody holds.
 *
 * @returns The refusal, or nothing at all. The endpoint answers 409 for a
 * task somebody already has, the reader included, which is why a claim has a
 * refusal of its own rather than the two a write runs into.
 */
export async function claimTaskAction(groupUid: string, taskUid: string): Promise<TaskPressState> {
  const target = parseEditTaskTarget({ groupUid, taskUid });

  if (!target.ok) return { error: "That task could not be found." };

  try {
    await claimTask(target.values.taskUid);
  } catch (error) {
    return { error: claimRefusalMessage(error) ?? actionFailureMessage(error) };
  }

  revalidateBoard(target.values.groupUid);
  return { error: null };
}

/**
 * Tells whoever holds a task that somebody is waiting on it.
 *
 * @returns The refusal, or nothing at all. **It revalidates nothing**: a nudge
 * changes no part of the task, so a redraw would cost a read and show the same
 * board back. The press reports the outcome itself.
 */
export async function nudgeTaskAction(groupUid: string, taskUid: string): Promise<TaskPressState> {
  const target = parseEditTaskTarget({ groupUid, taskUid });

  if (!target.ok) return { error: "That task could not be found." };

  try {
    await nudgeTask(target.values.taskUid);
  } catch (error) {
    return { error: nudgeRefusalMessage(error) ?? actionFailureMessage(error) };
  }

  return { error: null };
}

/**
 * Loads the page of a task's history that follows a cursor.
 *
 * @param taskUid The task, bound on the server rather than posted, so a press
 * can only ever ask for the history of the task it sits in.
 * @param fields The cursor the last page handed back.
 * @returns The page, or the line to show above the press. A refusal is an
 * answer rather than a throw: the list holding the pages has a failure slot
 * and revalidating would throw away what is on screen.
 */
export async function loadRoundPageAction(
  taskUid: string,
  fields: unknown,
): Promise<RoundPageResult> {
  const asked = typeof fields === "object" && fields !== null ? fields : {};
  const parsed = parseRoundPage({ ...asked, taskUid });

  if (!parsed.ok) {
    return { ok: false, message: parsed.errors.cursor ?? "That page cannot be loaded." };
  }

  try {
    return { ok: true, page: await getTaskHistory(parsed.values.taskUid, parsed.values.cursor) };
  } catch (error) {
    return { ok: false, message: pageFailureMessage(error, "rounds") };
  }
}

/**
 * Adds a tag to the household so a task can carry it in the colour it was
 * given, a task's own save posting names alone.
 *
 * @returns The name to attach. A name the household already holds comes back
 * as itself rather than as a failure: the reader asked for that tag, and only
 * a live one can answer a create that way.
 */
export async function createTaskTagAction(
  groupUid: string,
  name: string,
  color: string,
): Promise<NewTagState> {
  const parsed = parseCreateTag({ groupUid, name, color });

  if (!parsed.ok) return { name: null, error: parsed.errors.name ?? "That tag cannot be added." };

  try {
    const tag = await createTag(parsed.values);
    return { name: tag.name ?? parsed.values.name, error: null };
  } catch (error) {
    if (labelNameTakenMessage(error)) return { name: parsed.values.name, error: null };

    return { name: null, error: actionFailureMessage(error) };
  }
}

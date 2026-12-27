/**
 * Who may change one task. A third permission model: a group's settings go by
 * role and a label's presses go by control, but a task is its author's, with an
 * admin able to tidy up after a member who has lost interest in it.
 *
 * UX only. Spring is the authority, so every press still handles its own 403.
 */

import { isGroupAdmin } from "@/lib/groups/role/role";
import { canRecordRound } from "@/lib/tasks/completions/completions.helpers";
import type { TaskCompletion } from "@/lib/tasks/completions/completions.types";
import type { Task } from "@/lib/tasks/tasks/tasks.types";

/**
 * Whether the reader may edit, archive or delete this task.
 *
 * @param task The task, whose `createdBy` names the author's membership.
 * @param myMemberUid The reader's own membership in this group, which rides on
 * the group read rather than costing a roster call.
 * @param myRole The reader's role in the group.
 * @returns True for the author and for any admin. A task whose author the
 * response did not name is nobody's but an admin's, since there is nothing to
 * match the reader against.
 */
export function canEditTask(
  task: Task,
  myMemberUid: string | null,
  myRole: string | undefined,
): boolean {
  if (isGroupAdmin(myRole)) return true;

  const author = task.createdBy?.memberUid;
  return Boolean(author && myMemberUid && author === myMemberUid);
}

/**
 * Whether the reader may retire this task.
 *
 * @returns True for the author and for any admin, and only while the task is
 * not archived already: a second archive answers 200 and writes nothing, so
 * the press would do nothing visible.
 */
export function canArchiveTask(
  task: Task,
  myMemberUid: string | null,
  myRole: string | undefined,
): boolean {
  return task.status !== "ARCHIVED" && canEditTask(task, myMemberUid, myRole);
}

/**
 * Whether the task is somebody else's to record a round on.
 *
 * @returns True only where it is assigned to another member. An unassigned
 * task is anybody's, recording a round claiming it, and an admin is no
 * exception here: the endpoint refuses anybody but the assignee, whatever their
 * role, which is why this question is not `canEditTask`.
 */
export function assignedElsewhere(task: Task, myMemberUid: string | null): boolean {
  const assignee = task.assignedTo?.memberUid;

  return Boolean(assignee) && assignee !== myMemberUid;
}

/**
 * Whether the task is waiting for somebody to take it.
 *
 * @returns True only for a task nobody holds, which is the one a member may
 * claim without the right to hand it to anybody.
 */
export function isUnclaimed(task: Task): boolean {
  return !task.assignedTo?.memberUid;
}

/**
 * Whether the reader may take this task.
 *
 * @returns True for a task nobody holds that still has a round left. The
 * endpoint itself guards neither, so a finished or archived task with no
 * assignee would be claimed as readily as a live one.
 */
export function canClaimTask(task: Task): boolean {
  return isUnclaimed(task) && canRecordRound(task);
}

/**
 * Whether the reader may nudge whoever holds this task.
 *
 * @param task The task, whose `assignedTo` names the member a nudge reaches.
 * @param myMemberUid The reader's own membership in this group.
 * @returns True where the endpoint would take one: somebody holds the task, it
 * is not the reader, and the task is still waiting to be done. Those are the
 * three the backend refuses with a code, and all three are knowable here. **The
 * cooldown is not**: nothing on a task says when it was last nudged, so a drawn
 * press can still be refused with a 429 and that is the ordinary case. A
 * reader this cannot place is offered the press rather than denied it, since
 * the worst it can earn is the endpoint saying the task is already theirs.
 */
export function canNudgeTask(task: Task, myMemberUid: string | null): boolean {
  const holder = task.assignedTo?.memberUid;

  if (!holder || holder === myMemberUid) return false;

  // The endpoint's own `TaskStatus.OPEN`, which is TODO and IN_PROGRESS.
  return task.status === "TODO" || task.status === "IN_PROGRESS";
}

/**
 * Whether the reader may take this round back.
 *
 * @param task The task the round belongs to, whose status is what refuses an
 * archived one: an undo puts a task back to `TODO`, so the endpoint will not
 * let one bring a retired task back onto the board.
 * @param round The round in question.
 * @param newestUid The newest round the task has recorded, which is the only
 * one the endpoint takes back.
 * @returns True for the member the round is attributed to and for any admin,
 * which is the same pair the endpoint allows. A round attributed to nobody is
 * an admin's alone, there being nothing to match the reader against.
 */
export function canUndoRound(
  task: Task,
  round: TaskCompletion,
  newestUid: string | null,
  myMemberUid: string | null,
  myRole: string | undefined,
): boolean {
  if (task.status === "ARCHIVED") return false;
  if (!round.uid || round.uid !== newestUid) return false;
  if (isGroupAdmin(myRole)) return true;

  const doer = round.attributedTo?.memberUid;
  return Boolean(doer && myMemberUid && doer === myMemberUid);
}

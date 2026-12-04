/**
 * The line a history row is read out as. Spelled out whole, because the row
 * itself is digits, a pill and two unlabelled marks.
 */

import { minutesLabel } from "@/components/app/group/board/task-panel/task-view/task-view.helpers";
import { outcomeLabel } from "@/lib/tasks/completions/completions.helpers";
import type { TaskCompletion } from "@/lib/tasks/completions/completions.types";
import { shortDate } from "@/lib/time/day/day";
import { fullName } from "@/lib/users/name/name";

/**
 * Names one round: what became of it, which round it was, when it was
 * recorded, what it took, who did it and what it carries.
 *
 * @param said When the round was recorded, already worded, which the row shows
 * as well.
 * @param due The round this was, or null where none was recorded against one.
 */
export function roundLabel(
  round: TaskCompletion,
  said: string,
  due: Date | null,
  timeZone: string,
): string {
  const pieces = [
    outcomeLabel(round.outcome),
    due ? `for ${shortDate(due, timeZone)}` : null,
    said,
    round.minutes ? minutesLabel(round.minutes) : null,
    fullName(round.attributedTo?.name, round.attributedTo?.lastName),
    round.completionNote ? "with a note" : null,
    round.completionPhotoUid ? "with a photo" : null,
  ];

  return pieces.filter(Boolean).join(", ");
}

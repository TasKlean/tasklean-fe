/**
 * The task `?task=` named, read, with its own rounds under its facts. Its own
 * component so the panel beside it is a choice between modes rather than a
 * task's whole tree nested three deep inside one.
 */

import { loadRoundPageAction } from "@/app/(app)/app/groups/[uid]/actions/actions";
import { HistoryList } from "@/components/app/group/board/task-panel/task-view/history/history-list";
import { TaskView } from "@/components/app/group/board/task-panel/task-view/task-view";
import type { Category } from "@/lib/labels/categories/categories.types";
import type { RoundPage } from "@/lib/tasks/completions/completions.types";
import { canClaimTask, canNudgeTask } from "@/lib/tasks/permissions/permissions";
import type { Task } from "@/lib/tasks/tasks/tasks.types";

type OpenTaskProps = {
  task: Task;
  // Its first page of rounds, or null where that read failed, which costs the
  // history section and nothing else.
  history: RoundPage | null;
  categories: Category[];
  groupUid: string;
  // The reader's own membership, which is what tells a task they hold from one
  // somebody else does: only the latter may be nudged.
  myMemberUid: string | null;
  taskHref: string;
  undoneHref: string;
  undoable: boolean;
  now: Date;
  timeZone: string;
  // The household's own clock, which a due date is stored on.
  groupZone: string;
};

/** Renders one task's facts, with the rounds already recorded under them. */
export function OpenTask({
  task,
  history,
  categories,
  groupUid,
  myMemberUid,
  taskHref,
  undoneHref,
  undoable,
  now,
  timeZone,
  groupZone,
}: Readonly<OpenTaskProps>) {
  return (
    <TaskView
      task={task}
      category={categories.find((held) => held.uid === task.categoryUid)}
      groupUid={groupUid}
      canClaim={canClaimTask(task)}
      canNudge={canNudgeTask(task, myMemberUid)}
      now={now}
      timeZone={timeZone}
      groupZone={groupZone}
      history={
        history && task.uid ? (
          <HistoryList
            // Keyed on the count, so a round recorded just now remounts it: the
            // pages are state, and a revalidation misses them.
            key={history.total}
            loadMore={loadRoundPageAction.bind(null, task.uid)}
            first={history}
            taskHref={taskHref}
            groupUid={groupUid}
            canUndoNewest={undoable}
            undoneHref={undoneHref}
            now={now}
            timeZone={timeZone}
            groupZone={groupZone}
          />
        ) : null
      }
    />
  );
}

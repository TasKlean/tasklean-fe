/**
 * Whichever panel the URL opened, over the board behind it. At most one is ever
 * up, so this is a return per mode rather than a tree of conditions: the round
 * `?round=` names, then the task `?task=` names or the form for one being
 * created, then nothing at all.
 */

import type { OpenTaskFacts } from "@/app/(app)/app/groups/[uid]/page.helpers";
import { OpenTask } from "@/components/app/group/board/board-content/open-task";
import { RoundPanel } from "@/components/app/group/board/task-panel/round-panel/round-panel";
import { TaskPanel } from "@/components/app/group/board/task-panel/task-panel";
import { bylineLabel } from "@/components/app/group/board/task-panel/task-view/task-view.helpers";
import type { Category } from "@/lib/labels/categories/categories.types";
import { canRecordRound } from "@/lib/tasks/completions/completions.helpers";
import type { RoundPage, TaskCompletion } from "@/lib/tasks/completions/completions.types";
import type {
  BoardHrefs,
  BoardRequest,
  LabelChoice,
  TaskQuery,
  WhoChoice,
} from "@/lib/tasks/filter/filter.types";
import { canArchiveTask, canNudgeTask, canUndoRound } from "@/lib/tasks/permissions/permissions";
import type { Task } from "@/lib/tasks/tasks/tasks.types";
import { taskValues } from "@/lib/tasks/write/write";
import { dayKey } from "@/lib/time/day/day";

type BoardPanelsProps = {
  groupUid: string;
  open: Task | null;
  round: TaskCompletion | null;
  history: RoundPage | null;
  // The whole categories, which the open task is drawn with, where `labels` is
  // the same list narrowed to what a picker names them by.
  categories: Category[];
  labels: LabelChoice[];
  tags: LabelChoice[];
  members: WhoChoice[];
  facts: OpenTaskFacts;
  myMemberUid: string | null;
  myRole: string | undefined;
  request: BoardRequest;
  hrefs: BoardHrefs;
  path: string;
  query: TaskQuery;
  now: Date;
  timeZone: string;
  // The household's own clock, which a due date is stored on.
  groupZone: string;
};

/** Renders the round, the open task or the form, whichever the URL asked for. */
export function BoardPanels({
  groupUid,
  open,
  round,
  history,
  categories,
  labels,
  tags,
  members,
  facts,
  myMemberUid,
  myRole,
  request,
  hrefs,
  path,
  query,
  now,
  timeZone,
  groupZone,
}: Readonly<BoardPanelsProps>) {
  if (open && round) {
    return (
      <RoundPanel
        round={round}
        label={open.name ?? "Task details"}
        backHref={hrefs.task}
        groupUid={groupUid}
        canUndo={canUndoRound(open, round, facts.newestUid, myMemberUid, myRole)}
        undoneHref={hrefs.undone}
        now={now}
        timeZone={timeZone}
      />
    );
  }

  if (!open && !request.creating) return null;

  return (
    <TaskPanel
      view={
        open ? (
          <OpenTask
            task={open}
            history={history}
            categories={categories}
            groupUid={groupUid}
            myMemberUid={myMemberUid}
            taskHref={hrefs.task}
            undoneHref={hrefs.undone}
            undoable={facts.undoable}
            now={now}
            timeZone={timeZone}
            groupZone={groupZone}
          />
        ) : null
      }
      label={open?.name ?? "Task details"}
      creating={request.creating}
      // Only where the task is the reader's to change: the panel would
      // otherwise open a form on a task every save of which is refused.
      startEditing={facts.editable && request.editing}
      groupUid={groupUid}
      taskUid={open?.uid}
      values={taskValues(open ?? null, groupZone, timeZone)}
      photoUid={open?.photoUid ?? null}
      photoSignedUrl={open?.photoSignedUrl}
      categories={labels}
      tags={tags}
      members={members}
      // The reader's own, not the household's: a day picked with a time on it
      // converts forward, so the household's floor would block a valid choice.
      today={dayKey(now, timeZone)}
      byline={bylineLabel(open ?? null, now, timeZone)}
      canEdit={facts.editable}
      canComplete={open ? canRecordRound(open) : true}
      heldBy={facts.heldBy}
      doneFor={facts.doneFor}
      canSkip={facts.skippable}
      canArchive={open ? canArchiveTask(open, myMemberUid, myRole) : false}
      canNudge={open ? canNudgeTask(open, myMemberUid) : false}
      undone={request.undone}
      path={path}
      query={query}
      closeHref={hrefs.close}
    />
  );
}

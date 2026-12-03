/**
 * The panel one recorded round is read in. A fourth shape beside the reader,
 * the editor and the round being recorded, and the only one with a single
 * press: a round is a fact, so the one thing to do with it is take it back.
 *
 * `?round=` is what holds it open, so the way back is a link and the panel
 * survives a reload. Only the press itself is a client component.
 */

import { SidePanel } from "@/components/common/side-panel/side-panel";
import { RoundView } from "@/components/app/group/board/task-panel/round-panel/round-view";
import { UndoRound } from "@/components/app/group/board/task-panel/undo-round/undo-round";
import type { TaskCompletion } from "@/lib/tasks/completions/completions.types";

type RoundPanelProps = {
  round: TaskCompletion;
  // The task's own name, which is what the panel is announced as: the round
  // is a page of that task rather than a thing of its own.
  label: string;
  // Back to the task's facts, with the board's filter still on it.
  backHref: string;
  groupUid: string;
  // False where the endpoint would refuse: an archived task, a round that is
  // not the newest, and one that is not the reader's. UX only, as everywhere
  // else here, the press still handling its own refusal.
  canUndo: boolean;
  // The same way back, carrying the flag that reports the undo.
  undoneHref: string;
  now: Date;
  timeZone: string;
};

const KIND = "text-label-md text-muted-foreground truncate uppercase";

const FOOTER =
  "border-border/60 px-space-lg py-space-md gap-space-sm flex shrink-0 items-center justify-end border-t";

/** Renders one round of a task, with the way back to the task. */
export function RoundPanel({
  round,
  label,
  backHref,
  groupUid,
  canUndo,
  undoneHref,
  now,
  timeZone,
}: Readonly<RoundPanelProps>) {
  return (
    <SidePanel
      label={label}
      close={{ href: backHref, back: true }}
      dismissable
      header={<span className={KIND}>Recorded round</span>}
    >
      <RoundView round={round} now={now} timeZone={timeZone} />

      {canUndo && round.uid ? (
        <div className={FOOTER}>
          <UndoRound
            groupUid={groupUid}
            roundUid={round.uid}
            doneHref={undoneHref}
            place="footer"
          />
        </div>
      ) : null}
    </SidePanel>
  );
}

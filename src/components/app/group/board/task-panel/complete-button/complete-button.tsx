/**
 * Which Complete press a task gets, and the chevron beside it.
 *
 * Four shapes, picked here and drawn one file each: a dead press for a round
 * already done or a task somebody else holds, the press that only leads to a
 * photo where the task demands one, and otherwise the form that records a
 * round in one press.
 */

"use client";

import { CalendarCheck, Lock } from "lucide-react";
import { DeadPress } from "@/components/app/group/board/task-panel/complete-button/dead-press";
import { OtherWays } from "@/components/app/group/board/task-panel/complete-button/other-ways";
import { ProofPress } from "@/components/app/group/board/task-panel/complete-button/proof-press";
import { RecordForm } from "@/components/app/group/board/task-panel/complete-button/record-form";
import type { PanelNotice } from "@/components/app/group/board/task-panel/task-panel.types";

type CompleteButtonProps = {
  // The header's is a pill beside the task's name; the footer's is the press
  // the panel exists for and takes the width.
  size: "sm" | "lg";
  groupUid: string;
  taskUid: string;
  // A task asking for proof has no one-press path at all: the backend refuses
  // a round with no photo, so the press opens the view that takes one.
  requiresProof: boolean;
  // The member a task is assigned to, where that is not the reader. The
  // endpoint refuses anybody but the assignee, so the press is drawn dead and
  // says whose task it is; null for one that is the reader's or nobody's.
  heldBy: string | null;
  // The round already recorded, worded, where the task has been done ahead of
  // its schedule: the backend takes the next one only once that round has
  // passed, so the press says so instead of refusing the work typed into it.
  doneFor: string | null;
  // True while the panel's other press is recording. The header and the footer
  // are two forms with two pending flags, so one has to be told about the
  // other or a quick pair of presses records two rounds.
  busy: boolean;
  // False where the round is still ahead, which the endpoint refuses to skip:
  // doing one early is work that happened, where skipping one early is a
  // statement about a round nobody could have missed yet.
  canSkip: boolean;
  onBusy: (busy: boolean) => void;
  onDetails: () => void;
  onSkip: () => void;
  onNotice: (notice: PanelNotice) => void;
};

/** Renders the press this task earns, and the menu of other ways beside it. */
export function CompleteButton({
  size,
  groupUid,
  taskUid,
  requiresProof,
  heldBy,
  doneFor,
  busy,
  canSkip,
  onBusy,
  onDetails,
  onSkip,
  onNotice,
}: Readonly<CompleteButtonProps>) {
  if (doneFor) return <DeadPress Mark={CalendarCheck} reason={`Done for ${doneFor}`} size={size} />;

  if (heldBy) return <DeadPress Mark={Lock} reason={`Assigned to ${heldBy}`} size={size} />;

  // A task asking for proof leads with the view the first row would open, so
  // only the skip is left to offer and the chevron goes with it.
  const details = !requiresProof;
  const split = size === "lg" && (details || canSkip);

  return (
    <div className={`flex items-stretch ${size === "lg" ? "w-full" : ""}`}>
      {requiresProof ? (
        <ProofPress size={size} split={split} onDetails={onDetails} />
      ) : (
        <RecordForm
          size={size}
          groupUid={groupUid}
          taskUid={taskUid}
          split={split}
          busy={busy}
          onBusy={onBusy}
          onNotice={onNotice}
        />
      )}

      {split ? (
        <OtherWays
          offerDetails={details}
          offerSkip={canSkip}
          onDetails={onDetails}
          onSkip={onSkip}
        />
      ) : null}
    </div>
  );
}

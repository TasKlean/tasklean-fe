/**
 * The press that stands where the grey "Assigned to Ana" one used to: a task
 * somebody else holds cannot be finished here, but they can be told somebody
 * is waiting on it.
 *
 * Live at rest rather than revealing itself on a hover, which a touch screen
 * has not got: a control that looks disabled and is not cannot be recovered
 * from there. Who holds the task is still said by the Assigned to row above.
 */

"use client";

import { BellRing, Check, Loader2 } from "lucide-react";
import { useState } from "react";
import { nudgeTaskAction } from "@/app/(app)/app/groups/[uid]/actions/actions";
import {
  HELD,
  NUDGE,
  PRESS_ICON,
  SIZES,
} from "@/components/app/group/board/task-panel/complete-button/complete-button.styles";
import type { PanelNotice } from "@/components/app/group/board/task-panel/task-panel.types";

type NudgePressProps = {
  groupUid: string;
  taskUid: string;
  // Whoever holds the task, which the press names so it says who it reaches.
  heldBy: string;
  // The header's press is a pill beside the task's name; the footer's takes
  // the width of its row.
  size: "sm" | "lg";
  // Where a refusal is drawn, which is the panel's own notice rather than a
  // line of this press's own: the footer already has the slot.
  onNotice: (notice: PanelNotice) => void;
};

/** Renders the press that tells whoever holds the task. */
export function NudgePress({
  groupUid,
  taskUid,
  heldBy,
  size,
  onNotice,
}: Readonly<NudgePressProps>) {
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);

  /** Sends the nudge, then goes quiet or hands the refusal to the panel. */
  async function nudge() {
    setBusy(true);
    const answer = await nudgeTaskAction(groupUid, taskUid);
    setBusy(false);

    if (answer.error) onNotice({ tone: "error", text: answer.error });
    else setSent(true);
  }

  // Dead once it has been sent, which is what the backend's one-an-hour
  // cooldown has just made true: a second press would only earn a refusal.
  if (sent) {
    return (
      <button type="button" disabled className={`${HELD} ${SIZES[size]}`}>
        <Check className={PRESS_ICON} aria-hidden />
        <span className="truncate">{`Nudged ${heldBy}`}</span>
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={() => void nudge()}
      disabled={busy}
      aria-busy={busy}
      className={`${NUDGE} ${SIZES[size]}`}
    >
      {busy ? (
        <Loader2 className={`${PRESS_ICON} motion-safe:animate-spin`} aria-hidden />
      ) : (
        <BellRing className={PRESS_ICON} aria-hidden />
      )}
      <span className="truncate">{`Nudge ${heldBy}`}</span>
    </button>
  );
}

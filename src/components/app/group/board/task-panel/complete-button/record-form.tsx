/**
 * The press that records a round, which is a form posting an empty body: the
 * backend snapshots the task's own estimate, so one press is the whole of it
 * and this still works with no JavaScript.
 *
 * It owns the action's state, and reports both the in-flight flag and whatever
 * the round answered to the panel above it.
 */

"use client";

import { CircleCheck, Loader2 } from "lucide-react";
import { useActionState, useEffect } from "react";
import {
  completeTaskAction,
  type CompleteTaskState,
} from "@/app/(app)/app/groups/[uid]/actions/actions";
import {
  PRESS_ICON,
  SHELL,
  SIZES,
  SPLIT,
} from "@/components/app/group/board/task-panel/complete-button/complete-button.styles";
import type { PanelNotice } from "@/components/app/group/board/task-panel/task-panel.types";
import { useAnswerOnce } from "@/hooks/use-answer-once/use-answer-once";

type RecordFormProps = {
  size: "sm" | "lg";
  groupUid: string;
  taskUid: string;
  // True where the chevron is drawn beside it, which squares off this half.
  split: boolean;
  // True while the panel's other press is recording: two forms with two
  // pending flags, so a quick pair of presses would record two rounds.
  busy: boolean;
  onBusy: (busy: boolean) => void;
  onNotice: (notice: PanelNotice) => void;
};

const INITIAL: CompleteTaskState = { error: null, done: null };

/** Renders the one-press form and reports what it answered. */
export function RecordForm({
  size,
  groupUid,
  taskUid,
  split,
  busy,
  onBusy,
  onNotice,
}: Readonly<RecordFormProps>) {
  const [state, act, pending] = useActionState(completeTaskAction, INITIAL);

  useAnswerOnce(state, INITIAL, (answer) => {
    if (answer.done) onNotice({ tone: "success", text: answer.done });
    else if (answer.error) onNotice({ tone: "error", text: answer.error });
  });

  useEffect(() => {
    onBusy(pending);
  }, [pending, onBusy]);

  return (
    <form action={act} className={size === "lg" ? "flex min-w-0 flex-1" : "flex"}>
      <input type="hidden" name="groupUid" value={groupUid} />
      <input type="hidden" name="taskUid" value={taskUid} />

      <button
        type="submit"
        disabled={pending || busy}
        aria-busy={pending}
        className={`${SHELL} ${SIZES[size]} ${split ? SPLIT : "rounded-full"}`}
      >
        {pending ? (
          <Loader2 className={`${PRESS_ICON} motion-safe:animate-spin`} aria-hidden />
        ) : (
          <CircleCheck className={PRESS_ICON} aria-hidden />
        )}
        {pending ? "Recording..." : "Complete"}
      </button>
    </form>
  );
}

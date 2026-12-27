/**
 * Nudging whoever holds a task, from the chip that says who holds it. The same
 * idea as the pool chip being the press that takes an unheld task: the cell
 * that answers "whose is this" is the cell that does something about it.
 *
 * A nudge changes nothing about the task, so unlike a claim there is no
 * revalidation to redraw the chip. The press reports itself instead, and then
 * goes quiet, which is what the backend's one-an-hour cooldown has just made
 * true. It comes back on a reload, where the 429 carries the wording.
 */

"use client";

import { Check, Loader2 } from "lucide-react";
import { useState } from "react";
import { nudgeTaskAction } from "@/app/(app)/app/groups/[uid]/actions/actions";
import { AssigneeChip } from "@/components/app/group/board/assignee-chip/assignee-chip";
import { Tooltip } from "@/components/common/tooltip/tooltip";
import type { MemberSummary } from "@/lib/tasks/tasks/tasks.types";
import { fullName } from "@/lib/users/name/name";

type NudgeChipProps = {
  groupUid: string;
  taskUid: string;
  // Who holds the task, which the chip draws and the press names.
  member: MemberSummary | undefined;
  // The task's own name, so a board of identical chips names what each press
  // is about.
  taskName: string;
  // The circle alone until `sm`, as the chip it wraps draws it.
  compact?: boolean;
  // Which edge the line hangs from, since a chip at the right-hand end of a
  // card would otherwise push it off the board.
  align?: "start" | "end";
};

// `group`, because the colour belongs to the chip inside rather than to this
// box: the chip carries its own fill, which a background here would sit under.
const PRESS =
  "group focus-visible:ring-ring flex max-w-full rounded-full disabled:cursor-wait disabled:opacity-70 focus-visible:ring-2 focus-visible:outline-none";

const LINE =
  "bg-card border-border/60 shadow-level-3 text-label-sm absolute top-full z-30 mt-1 w-max max-w-56 rounded-lg border p-2";

const EDGE = { start: "left-0", end: "right-0" } as const;

// Absolute, so the tick costs the chip no width at all. `ring-card` is what
// lifts it off the pill it overlaps rather than a gap that would move things.
const DONE =
  "bg-success text-success-foreground ring-card absolute -top-1 -right-1 flex size-4 items-center justify-center rounded-full ring-2";

/** Renders the assignee's chip as the press that nudges them. */
export function NudgeChip({
  groupUid,
  taskUid,
  member,
  taskName,
  compact = false,
  align = "start",
}: Readonly<NudgeChipProps>) {
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const name = fullName(member?.name, member?.lastName) ?? "whoever has it";

  /** Sends the nudge, then says so or says why not. */
  async function nudge() {
    setBusy(true);
    setError(null);
    const answer = await nudgeTaskAction(groupUid, taskUid);
    setBusy(false);

    if (answer.error) setError(answer.error);
    else setSent(true);
  }

  // Quiet once it has been sent: the cooldown means a second press would only
  // earn a refusal, so the chip says what happened instead of inviting one.
  // The tick is a corner badge rather than a cell of its own, or saying so
  // would widen the chip and shift every row on the board.
  if (sent) {
    return (
      <span className="relative flex max-w-full">
        <AssigneeChip member={member} compact={compact} />
        <span className={DONE} aria-hidden>
          <Check className="size-3" />
        </span>
        <span className="sr-only">{`Nudged ${name}.`}</span>
      </span>
    );
  }

  return (
    <span className="relative z-10 flex max-w-full">
      <Tooltip text={`Nudge ${name}`} place={align === "end" ? "above-end" : "above-start"}>
        <button
          type="button"
          onClick={() => void nudge()}
          disabled={busy}
          aria-busy={busy}
          aria-label={`Nudge ${name} about ${taskName}`}
          className={PRESS}
        >
          {busy ? (
            <span className="flex size-8 items-center justify-center">
              <Loader2 className="size-4 shrink-0 motion-safe:animate-spin" aria-hidden />
            </span>
          ) : (
            <AssigneeChip member={member} compact={compact} press="nudge" />
          )}
        </button>
      </Tooltip>

      {error ? (
        <span role="alert" className={`${LINE} ${EDGE[align]} text-destructive`}>
          {error}
        </span>
      ) : null}
    </span>
  );
}

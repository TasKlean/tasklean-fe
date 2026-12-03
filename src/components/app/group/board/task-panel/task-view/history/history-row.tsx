/**
 * One recorded round in the task's history: the round it was recorded
 * against, what became of it, when it was recorded, what it took and who it is
 * attributed to.
 *
 * Built like a row on the board, down to the date column's own width and the
 * link stretched over the whole of it, which is what lets the newest round
 * carry an undo press beside that link rather than inside it. A client
 * component for the question that press asks, as a device's row is.
 */

"use client";

import { ChevronRight, ImageIcon, StickyNote } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { AssigneeChip } from "@/components/app/group/board/assignee-chip/assignee-chip";
import { ROW_DUE } from "@/components/app/group/board/board.styles";
import { OutcomePill } from "@/components/app/group/board/outcome-pill/outcome-pill";
import { minutesLabel } from "@/components/app/group/board/task-panel/task-view/task-view.helpers";
import { UndoRound } from "@/components/app/group/board/task-panel/undo-round/undo-round";
import { outcomeLabel } from "@/lib/tasks/completions/completions.helpers";
import type { TaskCompletion } from "@/lib/tasks/completions/completions.types";
import { parseApiDateOrNull } from "@/lib/time/api-date/api-date";
import { dayLabel, numericDate, shortDate, timeOfDay } from "@/lib/time/day/day";
import { fullName } from "@/lib/users/name/name";

type HistoryRowProps = {
  round: TaskCompletion;
  href: string;
  groupUid: string;
  // Null wherever the round cannot be taken back, which is every row but the
  // newest and all of them on an archived task.
  undoUid: string | null;
  // The task's own link carrying the flag that reports an undo.
  undoneHref: string;
  // The one instant the whole panel is measured against, so an appended page
  // agrees with the first and the browser hydrates to what the server drew.
  now: Date;
  timeZone: string;
};

// Four columns and two lines, the board's own shape: the date, what the round
// was, the member, then the press and the chevron, with the outer three
// centred down both lines.
const ROW =
  "border-border/60 hover:bg-muted has-[a:focus-visible]:ring-ring gap-x-space-sm p-space-sm relative grid grid-cols-[auto_minmax(0,1fr)_auto_auto] items-start gap-y-1 rounded-xl border transition-colors has-[a:focus-visible]:ring-2";

// The link covers the whole row through `after:inset-0`, so the undo press
// beside it is still a control of its own.
const MAIN =
  "gap-space-xs col-start-2 row-start-1 flex min-w-0 items-center after:absolute after:inset-0";

// Drawn like the task's own name, as on the board, but with no tone: a round
// that has been recorded can never be late.
const DIGITS = "text-body-lg-strong text-foreground tabular-nums";

const SAID = "text-label-sm text-muted-foreground col-start-2 row-start-2 truncate";

// A circle rather than a bare glyph, so a note and a photo read as marks on
// the round rather than as icons somebody forgot to label.
const MARK = "bg-muted text-muted-foreground grid size-6 shrink-0 place-items-center rounded-full";

const MARK_ICON = "size-3.5 shrink-0";

const ICON = "size-4 shrink-0 text-muted-foreground";

const SIDE = "row-span-2 row-start-1 self-center";

// Raised above the stretched link, which would otherwise take every press in
// this cell. The question takes the whole row instead, the grid's other cells
// standing aside for it.
const END = `${SIDE} gap-space-xs relative z-10 col-start-4 flex items-center`;

/** Renders one round as a row that opens it. */
export function HistoryRow({
  round,
  href,
  groupUid,
  undoUid,
  undoneHref,
  now,
  timeZone,
}: Readonly<HistoryRowProps>) {
  const [asking, setAsking] = useState(false);

  const recorded = parseApiDateOrNull(round.dateCompleted ?? round.dateCreated);
  const due = parseApiDateOrNull(round.dueDate);
  const who = fullName(round.attributedTo?.name, round.attributedTo?.lastName);
  const said = recorded
    ? `${dayLabel(recorded, now, timeZone)}, ${timeOfDay(recorded, timeZone)}`
    : "Date not recorded";
  const took = round.minutes ? minutesLabel(round.minutes) : null;

  const name = [
    outcomeLabel(round.outcome),
    due ? `for ${shortDate(due, timeZone)}` : null,
    said,
    took,
    who,
    round.completionNote ? "with a note" : null,
    round.completionPhotoUid ? "with a photo" : null,
  ]
    .filter(Boolean)
    .join(", ");

  return (
    <div className={ROW}>
      {asking ? null : (
        <>
          {/* The slot is kept on a round with no date of its own, so every
              pill down the list starts at one edge. */}
          <span className={`${ROW_DUE} ${DIGITS}`}>
            {due ? numericDate(due, now, timeZone) : null}
          </span>

          <Link href={href} aria-label={name} className={MAIN}>
            <OutcomePill outcome={round.outcome} />

            {round.completionNote ? (
              <span className={MARK}>
                <StickyNote className={MARK_ICON} aria-hidden />
              </span>
            ) : null}

            {round.completionPhotoUid ? (
              <span className={MARK}>
                <ImageIcon className={MARK_ICON} aria-hidden />
              </span>
            ) : null}
          </Link>

          <span className={SAID}>{took ? `${said} · ${took}` : said}</span>

          <span className={`${SIDE} col-start-3`}>
            <AssigneeChip member={round.attributedTo} compact />
          </span>
        </>
      )}

      {/* One cell for both, so a row with no press keeps the chevron exactly
          where every other row has it. */}
      <span className={asking ? "col-span-full" : END}>
        {undoUid ? (
          <UndoRound
            groupUid={groupUid}
            roundUid={undoUid}
            doneHref={undoneHref}
            place="row"
            onAsking={setAsking}
          />
        ) : null}

        {asking ? null : <ChevronRight className={ICON} aria-hidden />}
      </span>
    </div>
  );
}

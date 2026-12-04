/**
 * Taking one recorded round back. It asks first: the round's photo goes with
 * it and the task's schedule moves back to that round, so this is not a press
 * to make by accident.
 *
 * Drawn in the round's own panel and on the newest row of a task's history,
 * which `place` is the one flag for, as the Complete press has its two sizes.
 * A row hears the question open, so it can stand its own link aside.
 */

"use client";

import { Loader2, Undo2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { undoRoundAction } from "@/app/(app)/app/groups/[uid]/actions/actions";
import { FormNotice } from "@/components/common/form-notice";
import { Tooltip } from "@/components/common/tooltip/tooltip";

type UndoRoundProps = {
  groupUid: string;
  roundUid: string;
  // Where to land once the round is gone: the task's own link carrying the
  // flag that reports it, this press being unmounted by then.
  doneHref: string;
  // The footer of the round's own panel, or the newest row of the history.
  place: "footer" | "row";
  // Reports the question, so a row can stand its link aside while it is up.
  onAsking?: (asking: boolean) => void;
};

const LABEL = "Undo this round";

const QUESTION = "Undo this round? This cannot be undone.";

// The row's press is 36px, under the app's 44 floor as the claim chip and the
// filter pills are: a full-height press at the end of a history row pushes the
// member's own chip off a narrow phone.
const PRESS = {
  footer:
    "border-border/60 text-foreground hover:bg-muted focus-visible:ring-ring flex size-11 shrink-0 items-center justify-center rounded-full border transition-colors focus-visible:ring-2 focus-visible:outline-none",
  row: "border-border/60 text-foreground hover:bg-muted focus-visible:ring-ring flex size-9 shrink-0 items-center justify-center rounded-full border transition-colors focus-visible:ring-2 focus-visible:outline-none",
} as const;

const ICON = { footer: "size-5 shrink-0", row: "size-4 shrink-0" } as const;

// The row's question spans the whole row, whose own padding is 8px, so it
// carries its own: against the border it read as part of the row's frame. The
// panel's footer is padded already.
const ASKING = {
  footer: "gap-space-md flex w-full flex-col",
  row: "gap-space-md px-space-sm py-space-sm flex w-full flex-col",
} as const;

const CONFIRM =
  "bg-secondary text-secondary-foreground focus-visible:ring-ring text-label-md gap-space-xs px-space-sm flex min-h-11 shrink-0 items-center rounded-full transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-70 focus-visible:ring-2 focus-visible:outline-none";

const CANCEL =
  "text-label-md text-muted-foreground hover:text-foreground px-space-sm flex min-h-11 shrink-0 items-center rounded-full";

/** Renders the undo press and the question it turns into. */
export function UndoRound({
  groupUid,
  roundUid,
  doneHref,
  place,
  onAsking,
}: Readonly<UndoRoundProps>) {
  const router = useRouter();
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  /** Opens or closes the question, telling whoever is making room for it. */
  function ask(next: boolean) {
    setAsking(next);
    setError(null);
    onAsking?.(next);
  }

  /** Takes the round back, or reports why it is still there. */
  async function undo() {
    setBusy(true);
    const { error: refused } = await undoRoundAction(groupUid, roundUid);
    setBusy(false);

    // The question stays up with the line above it, the round still being
    // there: backing out is still the other answer.
    if (refused) {
      setError(refused);
      return;
    }

    // Replaced rather than pushed: a round that is gone is not somewhere to
    // go back to. The line it reports rides on the URL, the list remounting
    // on its own count and this press going with it.
    router.replace(doneHref);
  }

  if (!asking) {
    return (
      <Tooltip text={LABEL} place="above-end">
        <button type="button" onClick={() => ask(true)} aria-label={LABEL} className={PRESS[place]}>
          <Undo2 className={ICON[place]} aria-hidden />
        </button>
      </Tooltip>
    );
  }

  return (
    <div className={ASKING[place]}>
      {error ? <FormNotice tone="error">{error}</FormNotice> : null}

      {/* Neutral rather than red: the round goes but the task stays, so what
          the warning is about is that nothing puts the round back. */}
      <p className="text-body-md text-muted-foreground">{QUESTION}</p>

      <div className="gap-space-xs flex flex-wrap items-center justify-end">
        <button type="button" onClick={() => void undo()} disabled={busy} className={CONFIRM}>
          {busy ? (
            <Loader2 className="size-4 shrink-0 motion-safe:animate-spin" aria-hidden />
          ) : (
            <Undo2 className="size-4 shrink-0" aria-hidden />
          )}
          Undo it
        </button>

        <button type="button" onClick={() => ask(false)} disabled={busy} className={CANCEL}>
          Keep
        </button>
      </div>
    </div>
  );
}

/**
 * The ways to finish a round that are not one press: the longer view, and the
 * skip. Hung off the chevron that is the right-hand half of the Complete pill.
 *
 * Drawn only where there is something in it. A task asking for proof leads
 * with the longer view already, so its menu holds the skip alone, and a round
 * nobody could have missed yet cannot be written off at all.
 */

"use client";

import { ChevronUp, NotebookPen, SkipForward } from "lucide-react";
import { PRESS_ICON } from "@/components/app/group/board/task-panel/complete-button/complete-button.styles";
import { useDisclosure } from "@/hooks/use-disclosure/use-disclosure";

type OtherWaysProps = {
  // False where the one press cannot finish the round, which is what leaves
  // the longer view out of here: it is the press itself.
  offerDetails: boolean;
  offerSkip: boolean;
  onDetails: () => void;
  onSkip: () => void;
};

const CHEVRON =
  "bg-primary text-primary-foreground hover:bg-primary-strong border-primary-foreground/25 focus-visible:ring-ring flex min-h-11 w-11 shrink-0 items-center justify-center rounded-r-full border-l transition-colors focus-visible:ring-2 focus-visible:outline-none";

// Hung above, the footer being the last thing on the page, and never wider
// than a phone.
const PANEL =
  "bg-card border-border/60 shadow-level-3 p-space-xs absolute right-0 bottom-full z-30 mb-2 flex w-max max-w-[calc(100vw-2rem)] flex-col rounded-xl border";

const ITEM =
  "text-label-md gap-space-sm px-space-sm text-foreground hover:bg-muted flex min-h-11 w-full items-center rounded-lg text-left transition-colors";

/** Renders the chevron and, open, a row per other way. */
export function OtherWays({
  offerDetails,
  offerSkip,
  onDetails,
  onSkip,
}: Readonly<OtherWaysProps>) {
  const { open, toggle, close, root, trigger } = useDisclosure();

  /** Closes the menu on the way to whichever view was picked. */
  function pick(go: () => void) {
    close();
    go();
  }

  return (
    <div ref={root} className="relative flex">
      <button
        ref={trigger}
        type="button"
        aria-haspopup="true"
        aria-expanded={open}
        aria-label="Other ways to finish this round"
        onClick={toggle}
        className={CHEVRON}
      >
        <ChevronUp className={PRESS_ICON} aria-hidden />
      </button>

      {open ? (
        <div className={PANEL}>
          {offerDetails ? (
            <button type="button" onClick={() => pick(onDetails)} className={ITEM}>
              <NotebookPen className={PRESS_ICON} aria-hidden />
              Complete with details
            </button>
          ) : null}

          {offerSkip ? (
            <button type="button" onClick={() => pick(onSkip)} className={ITEM}>
              <SkipForward className={PRESS_ICON} aria-hidden />
              Skip this round
            </button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

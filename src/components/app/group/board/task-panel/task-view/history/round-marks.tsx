/**
 * The marks a recorded round carries: a note, a photo, or neither.
 *
 * Circles rather than bare glyphs, so they read as marks on the round rather
 * than as icons somebody forgot to label. The row spells both out in its own
 * name, which is why nothing here is read.
 */

import { ImageIcon, StickyNote } from "lucide-react";

type RoundMarksProps = {
  note: boolean;
  photo: boolean;
};

const MARK = "bg-muted text-muted-foreground grid size-6 shrink-0 place-items-center rounded-full";

const ICON = "size-3.5 shrink-0";

/** Renders a circle per mark the round holds. */
export function RoundMarks({ note, photo }: Readonly<RoundMarksProps>) {
  return (
    <>
      {note ? (
        <span className={MARK}>
          <StickyNote className={ICON} aria-hidden />
        </span>
      ) : null}

      {photo ? (
        <span className={MARK}>
          <ImageIcon className={ICON} aria-hidden />
        </span>
      ) : null}
    </>
  );
}

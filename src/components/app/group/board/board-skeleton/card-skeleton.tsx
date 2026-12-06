/**
 * One card's place while the board is being read. The picture is the card's own
 * two heights, a strip on a phone and the face of the card from `sm`, so a grid
 * of placeholders is as tall as the grid of cards replacing it.
 */

import { BLOCK, PILL } from "@/components/app/group/board/board-skeleton/board-skeleton.styles";

// The card's own frame, minus everything that answers to a pointer: a
// placeholder has no hover, no focus ring and nothing to press.
const CARD = "bg-card border-border/60 flex h-full w-full flex-col rounded-xl border";

// `FACE`'s own heights. No `rounded-t-xl` on the block itself: the fill is the
// picture's place, and the card's border is what rounds the corner.
const FACE = "h-36 w-full shrink-0 rounded-t-xl sm:h-48";

const BODY = "px-space-md py-space-sm gap-space-md flex min-w-0 flex-1 flex-col";

/** Renders one standing-in card. */
export function CardSkeleton() {
  return (
    <li className={CARD}>
      <span className={`${BLOCK} ${FACE}`} />

      <span className={BODY}>
        <span className={`${BLOCK} h-4 w-32`} />

        <span className="gap-space-xs flex items-center">
          <span className={`${PILL} h-6 w-14`} />
          <span className={`${PILL} h-6 w-20`} />
        </span>

        <span className="mt-auto flex items-center justify-between">
          <span className={`${PILL} size-9`} />
          <span className={`${BLOCK} h-4 w-10`} />
        </span>
      </span>
    </li>
  );
}

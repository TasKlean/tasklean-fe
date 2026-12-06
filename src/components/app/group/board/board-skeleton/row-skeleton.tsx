/**
 * One row's place while the board is being read. It wears the row's own grid and
 * its fixed date column, so a real row lands where its placeholder stood rather
 * than nudging the board as it arrives.
 */

import {
  ROW,
  ROW_DUE,
  ROW_MAIN,
  ROW_META,
  ROW_SIDE,
} from "@/components/app/group/board/board.styles";
import { BLOCK, PILL } from "@/components/app/group/board/board-skeleton/board-skeleton.styles";

/** Renders one standing-in row. */
export function RowSkeleton() {
  return (
    <li className={ROW}>
      <span className={ROW_DUE}>
        <span className={`${BLOCK} mx-auto block h-6 w-9`} />
      </span>

      <span className={ROW_MAIN}>
        <span className={`${PILL} h-6 w-16 shrink-0`} />
        <span className={`${BLOCK} h-6 w-full max-w-56`} />
      </span>

      {/* The quiet second line, which a phone has no room for: `ROW_META` is
          what hides it there, exactly as it does on a real row. */}
      <span className={ROW_META}>
        <span className={`${BLOCK} h-4 w-16`} />
        <span className={`${BLOCK} h-4 w-12`} />
      </span>

      <span className={ROW_SIDE}>
        <span className={`${PILL} size-9`} />
      </span>
    </li>
  );
}

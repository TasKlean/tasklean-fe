/**
 * The board's place while its reads are out. It follows the layout cookie, so
 * what stands in is the shape that is coming rather than a guess at one.
 */

import { BarSkeleton } from "@/components/app/group/board/board-skeleton/bar-skeleton";
import { CardSkeleton } from "@/components/app/group/board/board-skeleton/card-skeleton";
import { RowSkeleton } from "@/components/app/group/board/board-skeleton/row-skeleton";
import type { BoardView } from "@/lib/tasks/view/view.types";

type BoardSkeletonProps = {
  view: BoardView;
};

// Enough to fill a screen without claiming a page length nobody has asked for:
// the real page holds up to 100, and a placeholder that long reads as content.
const PLACES = [0, 1, 2, 3, 4, 5];

// The real list's own two frames, so the cards count their columns off the
// board's width here as well.
const LIST = "gap-space-sm flex flex-col";

const GRID = "gap-space-sm grid grid-cols-1 @xl:grid-cols-2 @5xl:grid-cols-3 @7xl:grid-cols-4";

/** Renders a standing-in board in whichever layout the reader last chose. */
export function BoardSkeleton({ view }: Readonly<BoardSkeletonProps>) {
  const cards = view === "cards";

  return (
    // Hidden rather than `aria-busy`: the list semantics are here to inherit the
    // real grid, and six empty rows announce as six empty rows.
    <div className="gap-space-md flex flex-col" aria-hidden>
      <BarSkeleton />

      <div className="gap-space-md @container flex flex-col">
        <ul className={cards ? GRID : LIST}>
          {PLACES.map((place) =>
            cards ? <CardSkeleton key={place} /> : <RowSkeleton key={place} />,
          )}
        </ul>
      </div>
    </div>
  );
}

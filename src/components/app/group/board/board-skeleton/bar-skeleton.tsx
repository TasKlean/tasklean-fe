/**
 * The board's bar while the board is being read. The real bar is a two-column
 * grid on a phone and one flex row from `sm`, and this holds the same shape so
 * the controls arriving do not move the list under them.
 */

import { BLOCK, PILL } from "@/components/app/group/board/board-skeleton/board-skeleton.styles";

/** Renders the standing-in bar. */
export function BarSkeleton() {
  return (
    <div className="border-border/60 pb-space-sm flex flex-col border-b">
      <div className="gap-space-sm grid grid-cols-2 items-center sm:flex sm:flex-row sm:items-center">
        {/* The layout picker, bottom left on a phone and leading the row from
            `sm`, which is why the placement classes are the real bar's own. */}
        <div className="col-start-1 row-start-2">
          <span className={`${PILL} block h-11 w-32`} />
        </div>

        <div className="col-span-2 row-start-1 sm:ml-auto">
          <span className={`${PILL} block h-11 w-full sm:w-64`} />
        </div>

        <div className="col-start-2 row-start-2 justify-self-end">
          <span className={`${PILL} block h-11 w-28`} />
        </div>
      </div>

      <span className={`${BLOCK} mt-space-sm ml-auto h-4 w-20`} />
    </div>
  );
}

/**
 * The panel's place while the first page is being read. It wears the panel's
 * own heading row, its filter track and `ROW` itself, so the real list lands
 * where the placeholder stood.
 *
 * Eight rows rather than a handful, and each the real row's own 61px: 24 and
 * 16 of block either side of a 4px gap come to the 44 a sentence and its meta
 * line measure, plus the row's 8 of padding twice and its rule. Eight of those
 * is 488 against the scroller's 28rem ceiling, so the box is already scrolling
 * and its slim gutter already reserved when the page lands. Seven stops 21px
 * short, and the rows would then shift sideways by the bar as it appeared.
 */

import {
  ICON_PRESS,
  ROW,
  SCOPE_BLANK,
  SCROLLER,
} from "@/components/app/chrome/notification-bell/notification-bell.styles";
import { BLOCK, PILL } from "@/components/common/skeleton/skeleton.styles";

// What fills the scroller's ceiling, worked out from the row's own height.
const ROWS = 8;

// Four lengths cycled, so a column of sentences reads as prose waiting rather
// than as one shape repeated.
const WIDTHS = ["w-48", "w-40", "w-52", "w-36"];

/** Renders the shape the panel will be, while its first page is read. */
export function PanelSkeleton() {
  return (
    <div aria-hidden>
      <div className="gap-space-sm px-space-md pt-space-sm flex items-center justify-between">
        <span className={`${BLOCK} h-5 w-28`} />

        <div className="gap-space-xs flex items-center">
          <span className={`${BLOCK} h-4 w-20`} />
          <span className={ICON_PRESS}>
            <span className={`${BLOCK} size-4`} />
          </span>
        </div>
      </div>

      <div className="px-space-md pt-space-xs pb-space-sm flex gap-1">
        <span className={`${PILL} h-8 w-12`} />
        <span className={`${PILL} h-8 w-16`} />
      </div>

      <div className={SCROLLER}>
        <ul>
          {Array.from({ length: ROWS }, (_, at) => (
            <li key={at} className={ROW}>
              <span className={SCOPE_BLANK}>
                <span className={`${BLOCK} block size-4`} />
              </span>

              <span className="min-w-0 flex-1">
                <span className={`${BLOCK} block h-6 ${WIDTHS[at % WIDTHS.length]} max-w-full`} />
                <span className={`${BLOCK} mt-1 block h-4 w-16`} />
              </span>

              <span className={`${BLOCK} size-8 shrink-0`} />
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

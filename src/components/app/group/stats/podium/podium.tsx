/**
 * The top three, inside the hero's own card: a step each, the crown on the
 * winner, and the blocks saying the rest.
 *
 * The steps are drawn in rank order and placed by CSS, so a reader hears first,
 * second, third while the eye sees the winner in the middle. Two steps drop the
 * grid to two columns, or the third place stands empty beside them.
 */

import { Crown } from "lucide-react";
import { Avatar } from "@/components/common/avatar/avatar";
import { metricLabel, shareName, shortName } from "@/lib/stats/share/share";
import type { ShareRow } from "@/lib/stats/share/share.types";
import type { ShareMetric } from "@/lib/stats/window/window.types";

type PodiumProps = {
  rows: readonly ShareRow[];
  by: ShareMetric;
};

// Second, first, third: the order a podium is looked at, off a list that is in
// the order it is read in.
const PLACE = ["order-2", "order-1", "order-3"];

const STEP = ["h-12", "h-8", "h-6"];

const FULL = 3;

/** Renders a step per row, the first of them crowned. */
export function Podium({ rows, by }: Readonly<PodiumProps>) {
  const full = rows.length === FULL;

  return (
    <ol className={`gap-space-xs grid items-end ${full ? "grid-cols-3" : "grid-cols-2"}`}>
      {rows.map((row, index) => (
        <li
          key={row.share.member?.memberUid ?? index}
          className={`gap-space-xs flex min-w-0 flex-col items-center ${full ? PLACE[index] : ""}`}
        >
          {/* The whole name and the place, which the step itself has no room
              for: the first name alone is what is drawn. */}
          <span className="sr-only">
            {row.tied ? "Joint place" : "Place"} {row.rank}, {shareName(row.share)}
          </span>

          {index === 0 ? (
            <Crown className="size-4 shrink-0" aria-hidden />
          ) : (
            <span className="size-4 shrink-0" aria-hidden />
          )}

          <Avatar
            photoUid={row.share.member?.photoUid}
            photoUrl={row.share.member?.photoUrl}
            name={row.share.member?.name}
            lastName={row.share.member?.lastName}
            size="sm"
          />

          <span className="text-label-md w-full truncate text-center" aria-hidden>
            {shortName(row.share)}
          </span>

          <span className="text-label-sm text-primary-foreground/75 w-full truncate text-center">
            {metricLabel(row.share, by)}
          </span>

          <span
            className={`bg-primary-foreground/15 w-full rounded-t-md ${STEP[index] ?? "h-6"}`}
            aria-hidden
          />
        </li>
      ))}
    </ol>
  );
}

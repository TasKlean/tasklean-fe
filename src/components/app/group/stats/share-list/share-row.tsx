/**
 * One member's share: their place, what they did, and the bar it comes to.
 *
 * The bar is `aria-hidden` and the figures beside it are not, so the row reads
 * as a sentence rather than as a chart nobody can hear. The even split is a
 * mark on the bar rather than a second bar, which is what lets a reader see
 * being behind without the row saying so in words.
 */

import { Avatar } from "@/components/common/avatar/avatar";
import { CAPTION, CHIP_SOFT } from "@/components/app/group/stats/stats.styles";
import { shareName, workDetail } from "@/lib/stats/share/share";
import type { ShareRow as Row, ShareTitle } from "@/lib/stats/share/share.types";
import type { ShareMetric } from "@/lib/stats/window/window.types";

type ShareRowProps = {
  row: Row;
  by: ShareMetric;
  // Zero where an even split is not worth marking, which keeps the mark's one
  // condition in the list rather than in every row.
  fairPercent: number;
  title: ShareTitle | null;
  mine: boolean;
};

/** Renders the row, with the fill tuned to whether it is the leading one. */
export function ShareRow({ row, by, fairPercent, title, mine }: Readonly<ShareRowProps>) {
  const name = shareName(row.share);

  return (
    <li className="bg-muted/40 p-space-md gap-space-sm flex flex-col rounded-lg">
      <div className="gap-space-sm flex items-start justify-between">
        <div className="gap-space-sm flex min-w-0 items-center">
          <span
            className="text-label-lg text-muted-foreground w-5 shrink-0 text-center"
            aria-hidden
          >
            {row.tied ? "=" : ""}
            {row.rank}
          </span>

          <Avatar
            photoUid={row.share.member?.photoUid}
            photoUrl={row.share.member?.photoUrl}
            name={row.share.member?.name}
            lastName={row.share.member?.lastName}
            size="sm"
          />

          <div className="min-w-0">
            <p className="gap-space-xs flex min-w-0 flex-wrap items-center">
              <span className="sr-only">
                {row.tied ? "Joint place" : "Place"} {row.rank},{" "}
              </span>

              <span className="text-body-lg text-foreground truncate">{name}</span>

              {mine ? <span className={CAPTION}>(you)</span> : null}

              {title ? <span className={CHIP_SOFT}>{title.label}</span> : null}
            </p>

            <p className={CAPTION}>{workDetail(row.share)}</p>
          </div>
        </div>

        <p className="shrink-0 text-right">
          <span className="text-title-md text-foreground">{row.percent}%</span>
          <span className={`${CAPTION} block`}>of {by === "rounds" ? "rounds" : "minutes"}</span>
        </p>
      </div>

      <div className="bg-muted relative h-2.5 w-full overflow-hidden rounded-full" aria-hidden>
        <div
          className={`h-full rounded-full ${row.rank === 1 ? "bg-primary" : "bg-secondary"}`}
          style={{ width: `${row.percent}%` }}
        />

        {fairPercent > 0 ? (
          <span
            className="bg-foreground/50 absolute inset-y-0 w-0.5"
            style={{ left: `${fairPercent}%` }}
          />
        ) : null}
      </div>
    </li>
  );
}

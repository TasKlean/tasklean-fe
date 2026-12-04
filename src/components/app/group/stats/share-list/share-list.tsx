/**
 * Everyone's share of the window, as a card of ranked rows.
 *
 * The figure the rows are ranked by is picked in this card's own header, which
 * is where a reader is looking when they want the other one, and the people who
 * have left sit in a block at the foot of it rather than in the places. The
 * even split the bars are marked against is named in the heading's own (i).
 */

import { MetricToggle } from "@/components/app/group/stats/metric-toggle";
import { FormerBlock } from "@/components/app/group/stats/share-list/former-block";
import { ShareRow } from "@/components/app/group/stats/share-list/share-row";
import { CAPTION, CARD } from "@/components/app/group/stats/stats.styles";
import { InfoTip } from "@/components/common/info-tip/info-tip";
import { titleFor } from "@/lib/stats/share/share";
import type { ShareTable, ShareTitle } from "@/lib/stats/share/share.types";
import type { StatsFilter } from "@/lib/stats/window/window.types";

type ShareListProps = {
  path: string;
  filter: StatsFilter;
  table: ShareTable;
  titles: readonly ShareTitle[];
  // The reader's own membership, so one row can say which of them it is.
  myMemberUid?: string;
};

const WHOLE = 100;

/** Renders the header, a row per member, and whoever has left. */
export function ShareList({ path, filter, table, titles, myMemberUid }: Readonly<ShareListProps>) {
  // Drawn only where an even split is a line somebody could aim for: one member
  // owns the lot, and nobody left behind owns nothing.
  const marked = table.fairPercent > 0 && table.fairPercent < WHOLE;

  return (
    <section className={`${CARD} p-space-lg gap-space-md flex flex-col`}>
      <div className="gap-space-sm flex flex-col sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <div className="relative flex min-w-0 items-center gap-1">
            <h3 className="text-title-md text-foreground">Member contributions</h3>
            <InfoTip
              label="Member contributions"
              text={
                marked
                  ? `The line on each bar marks an even split, ${table.fairPercent}% each.`
                  : "Contributions are shown as percentages of the total."
              }
              place="right"
            />
          </div>

          <p className={CAPTION}>Each member&apos;s share of the total contributions.</p>
        </div>

        <MetricToggle path={path} filter={filter} />
      </div>

      <ol className="gap-space-sm flex flex-col">
        {table.rows.map((row) => (
          <ShareRow
            key={row.share.member?.memberUid ?? row.rank}
            row={row}
            by={filter.by}
            fairPercent={marked ? table.fairPercent : 0}
            title={titleFor(titles, row.share.member?.memberUid)}
            mine={Boolean(myMemberUid) && row.share.member?.memberUid === myMemberUid}
          />
        ))}
      </ol>

      {table.former.length > 0 ? <FormerBlock former={table.former} /> : null}
    </section>
  );
}

/**
 * Which figure the rankings are read by. Two links on the same track the window
 * is picked on, so the pair reads as one vocabulary.
 *
 * It governs the podium as well as the list, the two being the same ranking: a
 * leader on the card and a different leader in the rows would be a bug nobody
 * could unsee.
 */

import Link from "next/link";
import { SEGMENT, SEGMENT_OFF, SEGMENT_ON, TRACK } from "@/components/app/group/stats/stats.styles";
import { METRIC_LABELS, statsHref } from "@/lib/stats/window/window";
import { SHARE_METRICS, type StatsFilter } from "@/lib/stats/window/window.types";

type MetricToggleProps = {
  path: string;
  filter: StatsFilter;
};

/** Renders a segment per figure, the one in force carrying the fill. */
export function MetricToggle({ path, filter }: Readonly<MetricToggleProps>) {
  return (
    <div className={`${TRACK} flex`} role="group" aria-label="Measured by">
      {SHARE_METRICS.map((by) => {
        const on = filter.by === by;

        return (
          <Link
            key={by}
            href={statsHref(path, { ...filter, by })}
            aria-current={on ? "true" : undefined}
            className={`${SEGMENT} ${on ? SEGMENT_ON : SEGMENT_OFF}`}
          >
            {METRIC_LABELS[by]}
          </Link>
        );
      })}
    </div>
  );
}

/**
 * The four windows as one track, from `sm` up. Links rather than a form: the
 * window is the URL, so the server decides which segment is on and the control
 * works with no JavaScript.
 */

import Link from "next/link";
import { SEGMENT, SEGMENT_OFF, SEGMENT_ON, TRACK } from "@/components/app/group/stats/stats.styles";
import { RANGE_LABELS, statsHref } from "@/lib/stats/window/window";
import { STATS_RANGES, type StatsFilter } from "@/lib/stats/window/window.types";

type RangeTrackProps = {
  path: string;
  filter: StatsFilter;
};

/** Renders a segment per preset, the one on screen carrying the fill. */
export function RangeTrack({ path, filter }: Readonly<RangeTrackProps>) {
  return (
    <div className={`${TRACK} hidden sm:flex`} role="group" aria-label="Window">
      {STATS_RANGES.map((range) => {
        const on = filter.range === range;

        return (
          <Link
            key={range}
            href={statsHref(path, { ...filter, range, from: "", to: "" })}
            aria-current={on ? "true" : undefined}
            className={`${SEGMENT} ${on ? SEGMENT_ON : SEGMENT_OFF}`}
          >
            {RANGE_LABELS[range]}
          </Link>
        );
      })}
    </div>
  );
}

/**
 * Which window the share is showing: the days it covers, and the four presets.
 *
 * Both shapes are drawn and one is hidden, because a track of four segments
 * does not fit a 360px phone and a dropdown is wasted on a screen that has
 * room for the lot. The column is what both panels hang from: a 288px panel
 * anchored to the pill itself would run off a phone, exactly as a field's own
 * bubble does.
 */

import { RangeDays } from "@/components/app/group/stats/range-picker/range-days";
import { RangeMenu } from "@/components/app/group/stats/range-picker/range-menu";
import { RangeTrack } from "@/components/app/group/stats/range-picker/range-track";
import type { StatsFilter, StatsWindow } from "@/lib/stats/window/window.types";

type RangePickerProps = {
  // Where every link points, which is the screen it is drawn on.
  path: string;
  filter: StatsFilter;
  shown: StatsWindow;
};

/** Renders the days pill, then the window control for the width in hand. */
export function RangePicker({ path, filter, shown }: Readonly<RangePickerProps>) {
  return (
    <div className="gap-space-sm relative flex w-full min-w-0 flex-col items-start lg:w-auto lg:items-end">
      <RangeDays path={path} filter={filter} shown={shown} />

      <RangeTrack path={path} filter={filter} />

      <RangeMenu path={path} filter={filter} />
    </div>
  );
}

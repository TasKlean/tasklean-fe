/**
 * The days the window actually covers, and the way to a window of your own.
 *
 * The pill is both: it names the days a preset works out to, which is the one
 * thing a preset's name does not say, and it opens the form that takes two of
 * the reader's own. The panel hangs off the control column rather than off this
 * pill, so a 288px box can never come out wider than the row it belongs to.
 */

"use client";

import { CalendarRange, ChevronDown } from "lucide-react";
import { CustomRange } from "@/components/app/group/stats/range-picker/custom-range";
import { PILL, PILL_ON } from "@/components/app/group/stats/stats.styles";
import { PANEL } from "@/components/common/filter-menu/filter-menu.styles";
import { useDisclosure } from "@/hooks/use-disclosure/use-disclosure";
import { windowDays } from "@/lib/stats/window/window";
import type { StatsFilter, StatsWindow } from "@/lib/stats/window/window.types";

type RangeDaysProps = {
  path: string;
  filter: StatsFilter;
  shown: StatsWindow;
};

/** Renders the days as the press that opens a window of your own. */
export function RangeDays({ path, filter, shown }: Readonly<RangeDaysProps>) {
  const { open, toggle, root, trigger } = useDisclosure();
  const own = !filter.range;

  return (
    <div ref={root} className="max-w-full">
      <button
        ref={trigger}
        type="button"
        onClick={toggle}
        aria-expanded={open}
        className={own ? PILL_ON : PILL}
      >
        <CalendarRange className="size-4 shrink-0" aria-hidden />
        <span className="truncate">{windowDays(shown)}</span>
        {/* The days are the name a reader hears, so what the press does is said
            after them rather than in an `aria-label` that would replace them. */}
        <span className="sr-only">, choose your own days</span>
        <ChevronDown className="size-4 shrink-0" aria-hidden />
      </button>

      {open ? (
        <div className={`${PANEL} left-0 w-72 max-w-full lg:right-0 lg:left-auto`}>
          <CustomRange path={path} filter={filter} />
        </div>
      ) : null}
    </div>
  );
}

/**
 * The four windows as a dropdown, below `sm`. Four segments measure some 380px
 * and a phone has not got it, so the choice collapses to one pill naming the
 * window it is on.
 *
 * A disclosure rather than a listbox: the panel holds links, so Tab already
 * moves correctly and the server is what says which row is current.
 */

"use client";

import { ChevronDown } from "lucide-react";
import Link from "next/link";
import {
  PANEL,
  ROW,
  ROW_OFF,
  ROW_ON,
  TRIGGER,
  TRIGGER_ARROW,
  TRIGGER_QUIET,
} from "@/components/common/filter-menu/filter-menu.styles";
import { useDisclosure } from "@/hooks/use-disclosure/use-disclosure";
import { RANGE_LABELS, statsHref } from "@/lib/stats/window/window";
import { STATS_RANGES, type StatsFilter } from "@/lib/stats/window/window.types";

type RangeMenuProps = {
  path: string;
  filter: StatsFilter;
};

const OWN_DAYS = "Your own days";

/** Renders the pill and, open, a row per preset. */
export function RangeMenu({ path, filter }: Readonly<RangeMenuProps>) {
  const { open, toggle, close, root, trigger } = useDisclosure();
  const name = filter.range ? RANGE_LABELS[filter.range] : OWN_DAYS;

  return (
    <div ref={root} className="w-full sm:hidden">
      <button
        ref={trigger}
        type="button"
        onClick={toggle}
        aria-expanded={open}
        aria-label={`Window: ${name}`}
        className={`${TRIGGER} ${TRIGGER_QUIET}`}
      >
        <span className="truncate">{name}</span>
        <ChevronDown className={TRIGGER_ARROW} aria-hidden />
      </button>

      {open ? (
        <ul className={`${PANEL} left-0 w-full`} aria-label="Window">
          {STATS_RANGES.map((range) => {
            const on = filter.range === range;

            return (
              <li key={range}>
                <Link
                  href={statsHref(path, { ...filter, range, from: "", to: "" })}
                  aria-current={on ? "true" : undefined}
                  // A client navigation keeps this mounted, so the panel is
                  // told to close rather than sitting over the window it just
                  // asked for.
                  onClick={close}
                  className={`${ROW} ${on ? ROW_ON : ROW_OFF}`}
                >
                  {RANGE_LABELS[range]}
                </Link>
              </li>
            );
          })}
        </ul>
      ) : null}
    </div>
  );
}

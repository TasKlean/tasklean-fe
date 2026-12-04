/**
 * Two days of the reader's own. A GET form, so applying a window is the same
 * navigation every preset is, and it works with no JavaScript beyond the press
 * that opened the panel.
 *
 * The figure the rankings are read by rides along as a hidden field: a GET form
 * posts only what it holds, so without it a window of your own would quietly
 * put the page back to minutes.
 */

"use client";

import { useState } from "react";
import { APPLY, DAY_FIELD, DAY_LABEL } from "@/components/common/filter-menu/filter-menu.styles";
import { DEFAULT_METRIC } from "@/lib/stats/window/window";
import type { StatsFilter } from "@/lib/stats/window/window.types";

type CustomRangeProps = {
  // Where the form posts, which is the screen it is already on.
  path: string;
  filter: StatsFilter;
};

/** Renders the two days and the press that applies them. */
export function CustomRange({ path, filter }: Readonly<CustomRangeProps>) {
  // Seeded from the URL and then its own, so a reader who closes the panel and
  // opens it again finds what they had typed.
  const [from, setFrom] = useState(filter.from);
  const [to, setTo] = useState(filter.to);

  return (
    <form
      method="get"
      action={path}
      aria-label="A window of your own"
      className="gap-space-sm px-space-md py-space-xs flex flex-col"
    >
      {filter.by === DEFAULT_METRIC ? null : <input type="hidden" name="by" value={filter.by} />}

      <label className={DAY_LABEL}>
        <span>From</span>
        {/* Capped at the other end, so the pair the endpoint refuses with a
            400 cannot be submitted. */}
        <input
          type="date"
          name="from"
          value={from}
          max={to || undefined}
          onChange={(event) => setFrom(event.target.value)}
          className={DAY_FIELD}
        />
      </label>

      <label className={DAY_LABEL}>
        <span>To</span>
        <input
          type="date"
          name="to"
          value={to}
          min={from || undefined}
          onChange={(event) => setTo(event.target.value)}
          className={DAY_FIELD}
        />
      </label>

      <button type="submit" className={APPLY}>
        Apply window
      </button>
    </form>
  );
}

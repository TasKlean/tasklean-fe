/**
 * What the share is showing, in all three of its vocabularies: the tokens in
 * the URL, the calendar days they stand for, and the instants the endpoint
 * takes.
 *
 * A preset is a token rather than a pair of dates, so a link somebody sends
 * still means this week when it is opened next week. Zone-aware and takes its
 * zone, like everything in `time/day`: the server renders this and the browser
 * hydrates it.
 */

import type { TaskStatsQuery } from "@/lib/stats/stats.types";
import {
  SHARE_METRICS,
  STATS_RANGES,
  type ShareMetric,
  type StatsFilter,
  type StatsParam,
  type StatsRange,
  type StatsSearchParams,
  type StatsWindow,
} from "@/lib/stats/window/window.types";
import { toApiOffsetDate } from "@/lib/time/api-date/api-date";
import { dayKey, dayName, dayStart, isDayKey, shiftDays } from "@/lib/time/day/day";

// The share opens on the reader's own current week. The endpoint's default is
// the UTC week, which is a different week for most of the world, so no caller
// ever relies on it.
export const DEFAULT_RANGE: StatsRange = "week";

// Time is what a household actually spends, so the rankings are read by it
// until somebody asks otherwise.
export const DEFAULT_METRIC: ShareMetric = "minutes";

export const RANGE_LABELS: Record<StatsRange, string> = {
  week: "This week",
  "last-week": "Last week",
  month: "This month",
  all: "All time",
};

export const METRIC_LABELS: Record<ShareMetric, string> = {
  minutes: "By minutes",
  rounds: "By rounds",
};

// What the trend is measured against, where there is a window the wording can
// honestly name. All time has nothing before it.
export const TREND_AGAINST: Partial<Record<StatsRange, string>> = {
  week: "last week",
  "last-week": "the week before",
  month: "the same days last month",
};

// A floor for the all-time window, the endpoint having no "everything" of its
// own: one end given, it opens the other.
const FIRST_DAY = "1970-01-01";

/** Takes the first value of a search param that may have arrived repeated. */
function one(value: StatsParam): string {
  return (Array.isArray(value) ? value[0] : value) ?? "";
}

/** Reads one end of a range, keeping only a day that exists. */
function dayParam(value: StatsParam): string {
  const day = one(value).trim();

  return isDayKey(day) ? day : "";
}

/** Finds the Monday of the week a day falls in. */
function weekStart(key: string): string {
  // Sunday is 0, so Monday is six days back from it rather than one day on.
  const weekday = new Date(`${key}T00:00:00Z`).getUTCDay();

  return shiftDays(key, -((weekday + 6) % 7));
}

/** Finds the first day of the month a day falls in. */
function monthStart(key: string): string {
  return `${key.slice(0, 7)}-01`;
}

/** Finds the first day of the month after the one a day falls in. */
function nextMonthStart(key: string): string {
  const year = Number(key.slice(0, 4));
  const month = Number(key.slice(5, 7));

  return month === 12 ? `${year + 1}-01-01` : `${year}-${String(month + 1).padStart(2, "0")}-01`;
}

/** Takes whichever of two days comes first, which a key's own order gives. */
function earlier(left: string, right: string): string {
  return left < right ? left : right;
}

/**
 * Reads which window and which figure the URL asks for.
 *
 * @param params What Next handed the page, where every value is caller-chosen.
 * @returns The preset it names, or the days of a range of the reader's own,
 * and the metric the rankings are read by. An unknown token, a day that does
 * not exist and a pair reading backwards all fall back to the default: the
 * last of those is a 400 with a message of the backend's own, and none of them
 * is a failure a reader could act on.
 */
export function statsFilter(params: StatsSearchParams): StatsFilter {
  // Read on its own: which figure the rows are ranked by is a different
  // question from which days they are counted over.
  const by = SHARE_METRICS.find((known) => known === one(params.by)) ?? DEFAULT_METRIC;
  const range = STATS_RANGES.find((known) => known === one(params.range));
  if (range) return { range, from: "", to: "", by };

  const from = dayParam(params.from);
  const to = dayParam(params.to);
  if ((!from && !to) || (from && to && from > to)) {
    return { range: DEFAULT_RANGE, from: "", to: "", by };
  }

  return { range: null, from, to, by };
}

/**
 * Works out the days a filter stands for.
 *
 * @param now What counts as today, passed down so the whole page agrees.
 * @param timeZone The reader's zone, which decides which day that is.
 * @returns Both ends as calendar days, inclusive. A week runs Monday to
 * Sunday and a month to its last day, so the window is the whole of what it
 * is named after rather than stopping at today: nothing is recorded ahead, so
 * a ceiling in the future costs nothing and the label stays true all week.
 */
export function statsWindow(filter: StatsFilter, now: Date, timeZone: string): StatsWindow {
  const today = dayKey(now, timeZone);

  if (!filter.range) return { from: filter.from || FIRST_DAY, to: filter.to || today };
  if (filter.range === "all") return { from: FIRST_DAY, to: today };
  if (filter.range === "month") {
    return { from: monthStart(today), to: shiftDays(nextMonthStart(today), -1) };
  }

  const start = filter.range === "week" ? weekStart(today) : shiftDays(weekStart(today), -7);

  return { from: start, to: shiftDays(start, 6) };
}

/**
 * Works out the window a trend is measured against.
 *
 * @returns The seven days before a week, and for a month the **same stretch**
 * of the month before: a month four days old measured against a whole month
 * would read as a collapse. Null where nothing could honestly be called the
 * window before, which is all time and a range of the reader's own.
 */
export function previousWindow(
  filter: StatsFilter,
  now: Date,
  timeZone: string,
): StatsWindow | null {
  if (!filter.range || !TREND_AGAINST[filter.range]) return null;

  if (filter.range === "month") {
    const today = dayKey(now, timeZone);
    // One day before this month began, which is the last day of the one before
    // it, so no month arithmetic is needed to find either end.
    const lastMonthEnd = shiftDays(monthStart(today), -1);
    const start = monthStart(lastMonthEnd);
    const elapsed = Number(today.slice(8, 10)) - 1;

    return { from: start, to: earlier(shiftDays(start, elapsed), lastMonthEnd) };
  }

  const window = statsWindow(filter, now, timeZone);

  return { from: shiftDays(window.from, -7), to: shiftDays(window.to, -7) };
}

/**
 * Turns a window into the parameters the share endpoint takes.
 *
 * @param timeZone The reader's own zone, which is what turns their calendar
 * days into the instants the endpoint compares against. Passed, never read.
 * @returns Both ends as instants carrying an offset, which is what this
 * endpoint binds: a bare local time binds too and then shifts the window by
 * the server's own offset without failing. The ceiling is the start of the day
 * after the last one, because `dateTo` is exclusive.
 */
export function statsQuery(window: StatsWindow, timeZone: string): TaskStatsQuery {
  return {
    dateFrom: toApiOffsetDate(dayStart(window.from, timeZone)),
    dateTo: toApiOffsetDate(dayStart(shiftDays(window.to, 1), timeZone)),
  };
}

/**
 * Writes a filter back as the search params that reproduce it.
 *
 * @returns Only what moves the page off its default, so the week a reader
 * lands on and the week they press for are the same URL.
 */
export function statsParams(filter: StatsFilter): URLSearchParams {
  const params = new URLSearchParams();

  if (filter.range) {
    if (filter.range !== DEFAULT_RANGE) params.set("range", filter.range);
  } else {
    if (filter.from) params.set("from", filter.from);
    if (filter.to) params.set("to", filter.to);
  }

  if (filter.by !== DEFAULT_METRIC) params.set("by", filter.by);

  return params;
}

/**
 * Builds the link that reads the share under one filter.
 *
 * @param filter The whole filter, so a control that changes one axis keeps
 * the other: a window pressed while reading by rounds stays by rounds.
 * @returns The path, with the query that reproduces the filter, and the bare
 * path for the default.
 */
export function statsHref(path: string, filter: StatsFilter): string {
  const query = statsParams(filter).toString();

  return query ? `${path}?${query}` : path;
}

/**
 * Spells the days a window actually covers out, for the pill above the track.
 *
 * @returns The two days, or the one they share. All time has no floor worth
 * naming, so it reads as the day it reaches instead.
 */
export function windowDays(window: StatsWindow): string {
  if (window.from === FIRST_DAY) return `Up to ${dayName(window.to)}`;
  if (window.from === window.to) return dayName(window.from);

  return `${dayName(window.from)} to ${dayName(window.to)}`;
}

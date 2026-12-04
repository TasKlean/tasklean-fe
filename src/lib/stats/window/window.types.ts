/** What the URL asks the share for, in the vocabularies it is carried in. */

export const STATS_RANGES = ["week", "last-week", "month", "all"] as const;

export type StatsRange = (typeof STATS_RANGES)[number];

// Which figure the rankings are read by. The totals are both drawn whatever
// this says: only an order can have one of them.
export const SHARE_METRICS = ["minutes", "rounds"] as const;

export type ShareMetric = (typeof SHARE_METRICS)[number];

export type StatsFilter = {
  // The preset the URL names, or null for a range of the reader's own.
  range: StatsRange | null;
  // The reader's own calendar days, set only for a custom range. Either end
  // may stand alone, which the endpoint takes by opening the other.
  from: string;
  to: string;
  // Governs every ranking on the page, the podium included, so two orders can
  // never be on screen at once.
  by: ShareMetric;
};

// The days a filter stands for, inclusive at both ends, in the reader's zone.
export type StatsWindow = {
  from: string;
  to: string;
};

export type StatsParam = string | string[] | undefined;

// What Next hands a page as `searchParams`.
export type StatsSearchParams = Record<string, StatsParam>;

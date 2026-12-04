import { describe, expect, it } from "vitest";
import {
  DEFAULT_RANGE,
  previousWindow,
  statsFilter,
  statsHref,
  statsQuery,
  statsWindow,
  windowDays,
} from "@/lib/stats/window/window";
import type { StatsFilter } from "@/lib/stats/window/window.types";

const ZONE = "Europe/Ljubljana";

const NOW = new Date("2026-12-03T09:00:00Z");

const PATH = "/app/groups/g1/stats";

function filter(fields: Partial<StatsFilter> = {}): StatsFilter {
  return { range: null, from: "", to: "", by: "minutes", ...fields };
}

describe("statsFilter", () => {
  it("opens on the reader's own week, by minutes, where the URL says nothing", () => {
    expect(statsFilter({})).toEqual({ range: DEFAULT_RANGE, from: "", to: "", by: "minutes" });
  });

  it("reads the figure the rankings are asked for", () => {
    expect(statsFilter({ by: "rounds" }).by).toBe("rounds");
    expect(statsFilter({ by: "guesses" }).by).toBe("minutes");
  });

  it("keeps the figure whichever window is named", () => {
    expect(statsFilter({ range: "all", by: "rounds" }).by).toBe("rounds");
    expect(statsFilter({ from: "2026-11-01", by: "rounds" }).by).toBe("rounds");
  });

  it("reads each preset the chips offer", () => {
    expect(statsFilter({ range: "last-week" }).range).toBe("last-week");
    expect(statsFilter({ range: "month" }).range).toBe("month");
    expect(statsFilter({ range: "all" }).range).toBe("all");
  });

  it("falls back to the default for a token nothing offers", () => {
    expect(statsFilter({ range: "fortnight" }).range).toBe(DEFAULT_RANGE);
  });

  it("keeps a range of the reader's own", () => {
    expect(statsFilter({ from: "2026-11-01", to: "2026-11-30" })).toEqual({
      range: null,
      from: "2026-11-01",
      to: "2026-11-30",
      by: "minutes",
    });
  });

  it("keeps one end on its own, which the endpoint answers by opening the other", () => {
    expect(statsFilter({ from: "2026-11-01" })).toMatchObject({ range: null, to: "" });
    expect(statsFilter({ to: "2026-11-30" })).toMatchObject({ range: null, from: "" });
  });

  it("drops a range that reads backwards rather than earning a 400", () => {
    expect(statsFilter({ from: "2026-11-30", to: "2026-11-01" }).range).toBe(DEFAULT_RANGE);
  });

  it("drops a day that does not exist", () => {
    expect(statsFilter({ from: "2026-02-31", to: "2026-03-05" })).toMatchObject({
      range: null,
      from: "",
      to: "2026-03-05",
    });
  });

  it("takes the first of a param that arrived repeated", () => {
    expect(statsFilter({ range: ["month", "all"] }).range).toBe("month");
  });

  it("prefers the preset where a URL names both", () => {
    expect(statsFilter({ range: "all", from: "2026-11-01", to: "2026-11-02" })).toEqual({
      range: "all",
      from: "",
      to: "",
      by: "minutes",
    });
  });
});

describe("statsWindow", () => {
  it("runs a week Monday to Sunday, whichever day it is read on", () => {
    expect(statsWindow(filter({ range: "week" }), NOW, ZONE)).toEqual({
      from: "2026-11-30",
      to: "2026-12-06",
    });
  });

  it("names the week before for last week", () => {
    expect(statsWindow(filter({ range: "last-week" }), NOW, ZONE)).toEqual({
      from: "2026-11-23",
      to: "2026-11-29",
    });
  });

  it("runs a month from its first day to its last", () => {
    expect(statsWindow(filter({ range: "month" }), NOW, ZONE)).toEqual({
      from: "2026-12-01",
      to: "2026-12-31",
    });
  });

  it("rolls a December month into January rather than month thirteen", () => {
    const december = new Date("2026-12-31T23:00:00Z");

    expect(statsWindow(filter({ range: "month" }), december, "UTC")).toEqual({
      from: "2026-12-01",
      to: "2026-12-31",
    });
  });

  it("runs a February to its own last day", () => {
    const february = new Date("2026-02-10T09:00:00Z");

    expect(statsWindow(filter({ range: "month" }), february, ZONE).to).toBe("2026-02-28");
  });

  it("reaches back to the first day for all time, and no further than today", () => {
    expect(statsWindow(filter({ range: "all" }), NOW, ZONE)).toEqual({
      from: "1970-01-01",
      to: "2026-12-03",
    });
  });

  it("opens the end the reader left out", () => {
    expect(statsWindow(filter({ from: "2026-11-01" }), NOW, ZONE)).toEqual({
      from: "2026-11-01",
      to: "2026-12-03",
    });

    expect(statsWindow(filter({ to: "2026-11-30" }), NOW, ZONE)).toEqual({
      from: "1970-01-01",
      to: "2026-11-30",
    });
  });

  it("reads the day the reader's own zone is on, not the server's", () => {
    const late = new Date("2026-12-06T23:30:00Z");

    expect(statsWindow(filter({ range: "week" }), late, "Pacific/Auckland")).toEqual({
      from: "2026-12-07",
      to: "2026-12-13",
    });
  });
});

describe("previousWindow", () => {
  it("measures this week against the one before it", () => {
    expect(previousWindow(filter({ range: "week" }), NOW, ZONE)).toEqual({
      from: "2026-11-23",
      to: "2026-11-29",
    });
  });

  it("measures last week against the week before that", () => {
    expect(previousWindow(filter({ range: "last-week" }), NOW, ZONE)).toEqual({
      from: "2026-11-16",
      to: "2026-11-22",
    });
  });

  it("measures a month against the same days of the one before it", () => {
    expect(previousWindow(filter({ range: "month" }), NOW, ZONE)).toEqual({
      from: "2026-11-01",
      to: "2026-11-03",
    });
  });

  it("stops a month's comparison at the last day the shorter month has", () => {
    const march = new Date("2026-03-31T09:00:00Z");

    expect(previousWindow(filter({ range: "month" }), march, ZONE)).toEqual({
      from: "2026-02-01",
      to: "2026-02-28",
    });
  });

  it("offers none where nothing could honestly be called the window before", () => {
    expect(previousWindow(filter({ range: "all" }), NOW, ZONE)).toBeNull();
    expect(previousWindow(filter({ from: "2026-11-01", to: "2026-11-30" }), NOW, ZONE)).toBeNull();
  });
});

describe("statsQuery", () => {
  it("sends instants carrying an offset, the ceiling exclusive", () => {
    expect(statsQuery({ from: "2026-11-30", to: "2026-12-06" }, ZONE)).toEqual({
      dateFrom: "2026-11-29T23:00:00Z",
      dateTo: "2026-12-06T23:00:00Z",
    });
  });

  it("reads the reader's own midnight, not the server's", () => {
    expect(statsQuery({ from: "2026-12-07", to: "2026-12-07" }, "Pacific/Auckland")).toEqual({
      dateFrom: "2026-12-06T11:00:00Z",
      dateTo: "2026-12-07T11:00:00Z",
    });
  });
});

describe("statsHref", () => {
  it("leaves the default week at the bare path", () => {
    expect(statsHref(PATH, filter({ range: "week" }))).toBe(PATH);
  });

  it("names any other preset", () => {
    expect(statsHref(PATH, filter({ range: "all" }))).toBe(`${PATH}?range=all`);
  });

  it("carries a range of the reader's own as its two days", () => {
    expect(statsHref(PATH, filter({ from: "2026-11-01", to: "2026-11-30" }))).toBe(
      `${PATH}?from=2026-11-01&to=2026-11-30`,
    );
  });

  it("carries one end on its own", () => {
    expect(statsHref(PATH, filter({ from: "2026-11-01" }))).toBe(`${PATH}?from=2026-11-01`);
  });

  it("leaves the figure off while it is the default and names the other", () => {
    expect(statsHref(PATH, filter({ range: "week", by: "minutes" }))).toBe(PATH);
    expect(statsHref(PATH, filter({ range: "week", by: "rounds" }))).toBe(`${PATH}?by=rounds`);
  });

  it("keeps the figure beside a window of either kind", () => {
    expect(statsHref(PATH, filter({ range: "month", by: "rounds" }))).toBe(
      `${PATH}?range=month&by=rounds`,
    );

    expect(statsHref(PATH, filter({ from: "2026-11-01", to: "2026-11-30", by: "rounds" }))).toBe(
      `${PATH}?from=2026-11-01&to=2026-11-30&by=rounds`,
    );
  });
});

describe("windowDays", () => {
  it("spells both ends of the window out", () => {
    expect(windowDays({ from: "2026-11-30", to: "2026-12-06" })).toBe("30 Nov 2026 to 6 Dec 2026");
  });

  it("reads one day as that day", () => {
    expect(windowDays({ from: "2026-12-04", to: "2026-12-04" })).toBe("4 Dec 2026");
  });

  it("names only the day all time reaches, there being no floor worth naming", () => {
    expect(windowDays({ from: "1970-01-01", to: "2026-12-04" })).toBe("Up to 4 Dec 2026");
  });
});

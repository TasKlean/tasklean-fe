import { describe, expect, it } from "vitest";
import { civilDue, dueCalendar, readDue } from "@/lib/tasks/due/moment/moment";

const GROUP = "Europe/Ljubljana";
const BEHIND = "America/Denver";
const AHEAD = "Asia/Tokyo";

describe("readDue", () => {
  it("says nothing for a task with no day", () => {
    expect(readDue(undefined, undefined, GROUP)).toEqual({ kind: "none" });
    expect(readDue("", "19:00", GROUP)).toEqual({ kind: "none" });
  });

  it("refuses a day that is not one, rather than formatting nonsense", () => {
    expect(readDue("2026-13-40", "19:00", GROUP)).toEqual({ kind: "none" });
    expect(readDue("tomorrow", undefined, GROUP)).toEqual({ kind: "none" });
  });

  it("reads a day with no time as a day, which has no moment to convert", () => {
    expect(readDue("2026-11-20", undefined, GROUP)).toEqual({ kind: "day", day: "2026-11-20" });
  });

  it("reads a day with a time as a moment on the household's clock", () => {
    const reading = readDue("2026-11-20", "19:00", GROUP);

    expect(reading.kind).toBe("moment");
    if (reading.kind === "moment") {
      expect(reading.at.toISOString()).toBe("2026-11-20T18:00:00.000Z");
    }
  });

  it("drops the seconds a LocalTime may carry, which a picker would not match", () => {
    expect(readDue("2026-11-20", "19:00:00", GROUP)).toEqual(readDue("2026-11-20", "19:00", GROUP));
  });

  it("falls back to the day for a time that is not one, the day still being true", () => {
    expect(readDue("2026-11-20", "25:00", GROUP)).toEqual({ kind: "day", day: "2026-11-20" });
    expect(readDue("2026-11-20", "19:60", GROUP)).toEqual({ kind: "day", day: "2026-11-20" });
  });
});

describe("dueCalendar", () => {
  // 10:00 where the household is, 02:00 in Denver, 18:00 in Tokyo.
  const now = new Date("2026-11-21T09:00:00Z");

  it("says nothing for a task with no due date", () => {
    expect(dueCalendar({ kind: "none" }, now, GROUP, BEHIND)).toBeNull();
  });

  it("keeps a day on the household's calendar, whoever is reading it", () => {
    const day = readDue("2026-11-21", undefined, GROUP);

    for (const reader of [GROUP, BEHIND, AHEAD]) {
      expect(dueCalendar(day, now, GROUP, reader)).toEqual({
        key: "2026-11-21",
        today: "2026-11-21",
        clock: null,
        at: null,
      });
    }
  });

  it("reads a moment on the reader's own calendar, with their today beside it", () => {
    const moment = readDue("2026-11-22", "02:00", GROUP);

    expect(dueCalendar(moment, now, GROUP, GROUP)).toMatchObject({
      key: "2026-11-22",
      today: "2026-11-21",
      clock: "02:00",
    });

    // The same stored moment is still the 21st, at 18:00, eight hours behind.
    expect(dueCalendar(moment, now, GROUP, BEHIND)).toMatchObject({
      key: "2026-11-21",
      today: "2026-11-21",
      clock: "18:00",
    });
  });

  it("reads the household's today on its own clock, not the reader's", () => {
    // 01:00 on the 22nd in Tokyo, still the 21st where the household is.
    const evening = new Date("2026-11-21T16:00:00Z");
    const day = readDue("2026-11-21", undefined, GROUP);

    expect(dueCalendar(day, evening, GROUP, AHEAD)?.today).toBe("2026-11-21");
  });
});

describe("civilDue", () => {
  it("writes a moment as the household's own wall clock", () => {
    expect(civilDue(new Date("2026-11-20T18:00:00Z"), GROUP)).toEqual({
      dueDate: "2026-11-20",
      dueTime: "19:00",
    });
  });

  it("crosses the household's midnight where the instant does", () => {
    expect(civilDue(new Date("2026-11-20T23:30:00Z"), GROUP)).toEqual({
      dueDate: "2026-11-21",
      dueTime: "00:30",
    });
  });

  it("round-trips a stored pair through a reader in another zone", () => {
    const reading = readDue("2026-11-20", "19:00", GROUP);

    expect(reading.kind).toBe("moment");
    if (reading.kind === "moment") {
      expect(civilDue(reading.at, GROUP)).toEqual({ dueDate: "2026-11-20", dueTime: "19:00" });
    }
  });
});

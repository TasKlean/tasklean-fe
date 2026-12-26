import { describe, expect, it } from "vitest";
import {
  countOn,
  entitiesOf,
  nextParent,
  parentState,
  resetRequest,
  rowsOf,
  sameGrid,
  setChannel,
  setEntity,
  requestFrom,
  toggleEvent,
} from "@/lib/notifications/settings/grid/grid";
import type { EventSetting } from "@/lib/notifications/settings/settings.types";

const GRID: EventSetting[] = [
  { event: "TASK_ASSIGNED", entity: "TASK", email: false, push: true },
  { event: "TASK_DELETED", entity: "TASK", email: false, push: true },
  { event: "MEMBER_JOINED", entity: "GROUP_MEMBER", email: true, push: true },
];

const HOURS = { start: "22:00:00", end: "07:00:00" };

describe("entitiesOf", () => {
  it("names each entity once, in the order the rows arrived", () => {
    expect(entitiesOf(GRID)).toEqual(["TASK", "GROUP_MEMBER"]);
  });

  it("drops an entity whose events the catalog no longer carries", () => {
    expect(entitiesOf(GRID.filter((row) => row.entity === "TASK"))).toEqual(["TASK"]);
  });
});

describe("rowsOf", () => {
  it("picks one section, keeping the order it arrived in", () => {
    expect(rowsOf(GRID, "TASK").map((row) => row.event)).toEqual(["TASK_ASSIGNED", "TASK_DELETED"]);
  });

  it("answers with nothing for a section that has no rows", () => {
    expect(rowsOf(GRID, "GROUP")).toEqual([]);
  });
});

describe("parentState", () => {
  it("is on where every row is on", () => {
    expect(parentState(rowsOf(GRID, "TASK"), "push")).toBe(true);
  });

  it("is off where every row is off", () => {
    expect(parentState(rowsOf(GRID, "TASK"), "email")).toBe(false);
  });

  it("is mixed where they disagree", () => {
    expect(parentState(GRID, "email")).toBe("mixed");
  });

  it("reads a section with no rows as off, not as mixed", () => {
    expect(parentState([], "push")).toBe(false);
  });
});

describe("nextParent", () => {
  it("turns a mixed row on", () => {
    expect(nextParent("mixed")).toBe(true);
  });

  it("turns an off row on", () => {
    expect(nextParent(false)).toBe(true);
  });

  it("turns an on row off", () => {
    expect(nextParent(true)).toBe(false);
  });
});

describe("toggleEvent", () => {
  it("inverts the one channel of the one row", () => {
    const next = toggleEvent(GRID, "TASK_ASSIGNED", "email");

    expect(next[0]).toEqual({ event: "TASK_ASSIGNED", entity: "TASK", email: true, push: true });
  });

  it("leaves every other row alone", () => {
    const next = toggleEvent(GRID, "TASK_ASSIGNED", "email");

    expect(next.slice(1)).toEqual(GRID.slice(1));
  });

  it("does not mutate the draft it was given", () => {
    toggleEvent(GRID, "TASK_ASSIGNED", "email");

    expect(GRID[0].email).toBe(false);
  });
});

describe("setEntity", () => {
  it("sets the channel the same way on every row of that section", () => {
    const next = setEntity(GRID, "TASK", "email", true);

    expect(rowsOf(next, "TASK").every((row) => row.email)).toBe(true);
  });

  it("leaves the other sections alone", () => {
    const next = setEntity(GRID, "TASK", "email", true);

    expect(rowsOf(next, "GROUP_MEMBER")).toEqual(rowsOf(GRID, "GROUP_MEMBER"));
  });

  it("leaves the other channel alone", () => {
    const next = setEntity(GRID, "TASK", "email", true);

    expect(rowsOf(next, "TASK").every((row) => row.push)).toBe(true);
  });

  it("turns rows off as readily as on", () => {
    const next = setEntity(GRID, "TASK", "push", false);

    expect(rowsOf(next, "TASK").some((row) => row.push)).toBe(false);
  });
});

describe("setChannel", () => {
  it("sets one channel on every row there is", () => {
    expect(setChannel(GRID, "email", true).every((row) => row.email)).toBe(true);
  });

  it("leaves the other channel alone", () => {
    expect(setChannel(GRID, "email", true).every((row) => row.push)).toBe(true);
  });

  it("does not mutate the draft it was given", () => {
    setChannel(GRID, "email", true);

    expect(GRID[0].email).toBe(false);
  });
});

describe("sameGrid", () => {
  it("is true for a draft nobody has touched", () => {
    expect(sameGrid(GRID, [...GRID])).toBe(true);
  });

  it("is false once one flag has moved", () => {
    expect(sameGrid(GRID, toggleEvent(GRID, "TASK_ASSIGNED", "email"))).toBe(false);
  });

  it("is false when the rows themselves differ", () => {
    expect(sameGrid(GRID, GRID.slice(1))).toBe(false);
  });
});

describe("requestFrom", () => {
  const NAMES = ["TASK_ASSIGNED", "TASK_DELETED", "MEMBER_JOINED"];

  it("writes every row out, not only the ones that were ticked", () => {
    const body = requestFrom(NAMES, { email: ["MEMBER_JOINED"], push: NAMES }, HOURS);

    expect(body.events).toEqual([
      { event: "TASK_ASSIGNED", email: false, push: true },
      { event: "TASK_DELETED", email: false, push: true },
      { event: "MEMBER_JOINED", email: true, push: true },
    ]);
  });

  it("keeps a row that is off in both columns, which neither list names", () => {
    const body = requestFrom(NAMES, { email: [], push: [] }, HOURS);

    expect(body.events).toHaveLength(3);
    expect(body.events.every((row) => !row.email && !row.push)).toBe(true);
  });

  it("leaves the section off each row, which the body has no field for", () => {
    expect(requestFrom(NAMES, { email: [], push: [] }, HOURS).events[0]).not.toHaveProperty(
      "entity",
    );
  });

  it("sends the quiet hours back, since a save that omits them clears them", () => {
    expect(requestFrom(NAMES, { email: [], push: [] }, HOURS)).toMatchObject({
      quietHoursStart: "22:00:00",
      quietHoursEnd: "07:00:00",
    });
  });

  it("sends neither hour as null, which the endpoint takes as unset", () => {
    expect(requestFrom(NAMES, { email: [], push: [] }, { start: null, end: null })).toMatchObject({
      quietHoursStart: null,
      quietHoursEnd: null,
    });
  });
});

describe("resetRequest", () => {
  it("names no rows, which stores nothing and falls back to the defaults", () => {
    expect(resetRequest(HOURS).events).toEqual([]);
  });

  it("still sends the quiet hours back", () => {
    expect(resetRequest(HOURS)).toMatchObject({
      quietHoursStart: "22:00:00",
      quietHoursEnd: "07:00:00",
    });
  });
});

describe("countOn", () => {
  it("counts only the rows that channel is on for", () => {
    expect(countOn(GRID, "email")).toBe(1);
    expect(countOn(GRID, "push")).toBe(3);
  });
});

import { describe, expect, it } from "vitest";
import {
  mutedFrom,
  sameMutes,
  sectionState,
  setMuted,
  setRows,
} from "@/lib/notifications/settings/mutes/mutes";
import type { EventSetting } from "@/lib/notifications/settings/settings.types";

const ROWS: EventSetting[] = [
  { event: "TASK_ASSIGNED", entity: "TASK", email: false, push: true },
  { event: "TASK_DELETED", entity: "TASK", email: false, push: true },
  { event: "MEMBER_JOINED", entity: "GROUP_MEMBER", email: true, push: true },
];

describe("setMuted", () => {
  it("silences a row that is turned off", () => {
    expect(setMuted([], "TASK_ASSIGNED", false)).toEqual(["TASK_ASSIGNED"]);
  });

  it("lifts the silence on a row that is turned on", () => {
    expect(setMuted(["TASK_ASSIGNED", "TASK_DELETED"], "TASK_ASSIGNED", true)).toEqual([
      "TASK_DELETED",
    ]);
  });

  it("silences an event once, however often it is turned off", () => {
    expect(setMuted(["TASK_ASSIGNED"], "TASK_ASSIGNED", false)).toEqual(["TASK_ASSIGNED"]);
  });
});

describe("sectionState", () => {
  it("is on where every row is heard", () => {
    expect(sectionState(ROWS, [])).toBe(true);
  });

  it("is off where none is", () => {
    expect(
      sectionState(
        ROWS,
        ROWS.map((row) => row.event),
      ),
    ).toBe(false);
  });

  it("is mixed where they disagree, which announces as indeterminate", () => {
    expect(sectionState(ROWS, ["TASK_DELETED"])).toBe("mixed");
  });
});

describe("setRows", () => {
  it("silences every row a switch stands for", () => {
    expect(setRows([], ROWS, false)).toEqual(["TASK_ASSIGNED", "TASK_DELETED", "MEMBER_JOINED"]);
  });

  it("leaves the rows it does not stand for alone", () => {
    const tasks = ROWS.filter((row) => row.entity === "TASK");

    expect(setRows(["MEMBER_JOINED"], tasks, false)).toEqual([
      "MEMBER_JOINED",
      "TASK_ASSIGNED",
      "TASK_DELETED",
    ]);
  });

  it("lifts every silence a switch stands for", () => {
    expect(setRows(["TASK_ASSIGNED", "MEMBER_JOINED"], ROWS, true)).toEqual([]);
  });
});

describe("sameMutes", () => {
  it("ignores the order the two lists are in", () => {
    expect(sameMutes(["a", "b"], ["b", "a"])).toBe(true);
  });

  it("sees a silence the draft has added", () => {
    expect(sameMutes(["a"], ["a", "b"])).toBe(false);
  });

  it("sees a silence the draft has lifted", () => {
    expect(sameMutes(["a", "b"], ["a"])).toBe(false);
  });
});

describe("mutedFrom", () => {
  it("names every row the reader did not keep, in the order they arrived", () => {
    expect(mutedFrom(ROWS, ["MEMBER_JOINED"])).toEqual(["TASK_ASSIGNED", "TASK_DELETED"]);
  });

  it("names nothing where every row is kept", () => {
    expect(
      mutedFrom(
        ROWS,
        ROWS.map((row) => row.event),
      ),
    ).toEqual([]);
  });
});

import { describe, expect, it } from "vitest";
import { dueDigits, dueLabel, dueSpelled } from "@/lib/tasks/due/due";
import type { Task } from "@/lib/tasks/tasks/tasks.types";

const GROUP = "Europe/Ljubljana";
const READER = "Europe/Ljubljana";
const BEHIND = "America/Denver";
const AHEAD = "Asia/Tokyo";

const NOW = new Date("2026-11-21T09:00:00Z");

function task(fields: Partial<Task>): Task {
  return { uid: "t1", ...fields };
}

describe("dueLabel", () => {
  it("says nothing for a task nobody put a date on", () => {
    expect(dueLabel(task({}), NOW, GROUP, READER)).toBeNull();
  });

  it("takes the backend's own verdict rather than comparing the dates again", () => {
    const label = dueLabel(
      task({ dueDate: "2026-11-21", dueTime: "09:00", overdue: true }),
      NOW,
      GROUP,
      READER,
    );

    expect(label).toMatchObject({ text: "Overdue (21 Nov, 09:00)", tone: "overdue" });
  });

  it("names today rather than dating it, and says the hour it is due by", () => {
    const label = dueLabel(task({ dueDate: "2026-11-21", dueTime: "19:00" }), NOW, GROUP, READER);

    expect(label).toMatchObject({ text: "Due today (19:00)", tone: "soon" });
  });

  it("names tomorrow, with the date and the time behind the word", () => {
    const label = dueLabel(task({ dueDate: "2026-11-22", dueTime: "08:00" }), NOW, GROUP, READER);

    expect(label).toMatchObject({ text: "Due tomorrow (22 Nov, 08:00)", tone: "soon" });
  });

  it("dates anything further off, with the time after the date", () => {
    const label = dueLabel(task({ dueDate: "2026-11-28", dueTime: "08:00" }), NOW, GROUP, READER);

    expect(label).toMatchObject({ text: "Due 28 Nov, 08:00", tone: "later" });
  });

  it("says no time at all for a task due sometime that day", () => {
    expect(dueLabel(task({ dueDate: "2026-11-21" }), NOW, GROUP, READER)?.text).toBe("Due today");
    expect(dueLabel(task({ dueDate: "2026-11-27" }), NOW, GROUP, READER)?.text).toBe("Due 27 Nov");
    expect(dueLabel(task({ dueDate: "2026-11-21", overdue: true }), NOW, GROUP, READER)?.text).toBe(
      "Overdue (21 Nov)",
    );
  });

  it("drops the seconds a LocalTime may carry rather than reading no time", () => {
    const label = dueLabel(
      task({ dueDate: "2026-11-21", dueTime: "19:00:00" }),
      NOW,
      GROUP,
      READER,
    );

    expect(label?.text).toBe("Due today (19:00)");
  });

  it("reads a nonsense time as a day rather than losing the date with it", () => {
    const label = dueLabel(task({ dueDate: "2026-11-21", dueTime: "25:00" }), NOW, GROUP, READER);

    expect(label?.text).toBe("Due today");
  });

  it("shows a timed task on the reader's own clock, the household's being where it is stored", () => {
    const timed = task({ dueDate: "2026-11-21", dueTime: "19:00" });

    expect(dueLabel(timed, NOW, GROUP, READER)?.text).toBe("Due today (19:00)");
    expect(dueLabel(timed, NOW, GROUP, BEHIND)?.text).toBe("Due today (11:00)");
  });

  it("moves a timed task onto the reader's day where the two calendars differ", () => {
    const timed = task({ dueDate: "2026-11-22", dueTime: "02:00" });

    expect(dueLabel(timed, NOW, GROUP, READER)?.text).toBe("Due tomorrow (22 Nov, 02:00)");
    expect(dueLabel(timed, NOW, GROUP, BEHIND)?.text).toBe("Due today (18:00)");
  });

  it("keeps an undated task on the household's calendar, for a reader ahead of it", () => {
    // 01:00 on the 22nd in Tokyo, still the 21st where the household is.
    const evening = new Date("2026-11-21T16:00:00Z");

    expect(dueLabel(task({ dueDate: "2026-11-21" }), evening, GROUP, AHEAD)?.text).toBe(
      "Due today",
    );
  });
});

describe("dueSpelled", () => {
  it("says nothing for a task nobody put a date on", () => {
    expect(dueSpelled(task({}), NOW, GROUP, READER)).toBeNull();
  });

  it("names today and tomorrow and keeps the time beside the word", () => {
    expect(
      dueSpelled(task({ dueDate: "2026-11-21", dueTime: "18:00" }), NOW, GROUP, READER),
    ).toMatchObject({
      text: "Today, 18:00",
      tone: "soon",
      title: "21 November",
    });

    expect(
      dueSpelled(task({ dueDate: "2026-11-22", dueTime: "08:00" }), NOW, GROUP, READER),
    ).toMatchObject({
      text: "Tomorrow, 08:00",
      tone: "soon",
      title: "22 November",
    });
  });

  it("names the day alone where no time was typed", () => {
    expect(dueSpelled(task({ dueDate: "2026-11-21" }), NOW, GROUP, READER)).toMatchObject({
      text: "Today",
    });
  });

  it("spells any other day out, putting the time it cannot show in the title", () => {
    const spelled = dueSpelled(
      task({ dueDate: "2026-12-02", dueTime: "08:00" }),
      NOW,
      GROUP,
      READER,
    );

    expect(spelled).toMatchObject({ text: "2 December", tone: "later", title: "Due 2 Dec, 08:00" });
  });

  it("names the axis instead where the words are the whole date", () => {
    const spelled = dueSpelled(task({ dueDate: "2026-12-02" }), NOW, GROUP, READER);

    expect(spelled).toMatchObject({ text: "2 December", title: "Due date" });
  });

  it("keeps the date on a task that is late, which is how late it is", () => {
    const spelled = dueSpelled(
      task({ dueDate: "2026-11-21", dueTime: "09:00", overdue: true }),
      NOW,
      GROUP,
      READER,
    );

    expect(spelled).toMatchObject({
      text: "21 November",
      tone: "overdue",
      title: "Overdue (21 Nov, 09:00)",
    });
  });
});

describe("dueDigits", () => {
  it("says nothing for a task nobody put a date on", () => {
    expect(dueDigits(task({}), NOW, GROUP, READER)).toBeNull();
  });

  it("dates a task in digits, keeping the wording as the title", () => {
    const digits = dueDigits(task({ dueDate: "2026-11-22", dueTime: "08:00" }), NOW, GROUP, READER);

    expect(digits).toMatchObject({
      text: "22/11",
      tone: "soon",
      title: "Due tomorrow (22 Nov, 08:00)",
    });
  });

  it("says when the digits carry a year, the column being too narrow for one", () => {
    expect(
      dueDigits(task({ dueDate: "2025-12-30", overdue: true }), NOW, GROUP, READER),
    ).toMatchObject({ text: "30/12/25", year: true });

    expect(dueDigits(task({ dueDate: "2026-12-30" }), NOW, GROUP, READER)).toMatchObject({
      text: "30/12",
      year: false,
    });
  });

  it("carries no year on a task due today, which is drawn as the hour", () => {
    expect(
      dueDigits(task({ dueDate: "2026-11-21", dueTime: "19:00" }), NOW, GROUP, READER),
    ).toMatchObject({ text: "19:00", year: false });
  });

  it("shows the time instead of the date for a task due today", () => {
    const digits = dueDigits(task({ dueDate: "2026-11-21", dueTime: "19:00" }), NOW, GROUP, READER);

    expect(digits).toMatchObject({ text: "19:00", title: "Due today (19:00)" });
  });

  it("keeps the date for today where nobody typed a time", () => {
    expect(dueDigits(task({ dueDate: "2026-11-21" }), NOW, GROUP, READER)).toMatchObject({
      text: "21/11",
      title: "Due today",
    });
  });

  it("still shows the hour on a task already late today", () => {
    const digits = dueDigits(
      task({ dueDate: "2026-11-21", dueTime: "07:00", overdue: true }),
      NOW,
      GROUP,
      READER,
    );

    expect(digits).toMatchObject({ text: "07:00", tone: "overdue" });
  });

  it("carries the tone, so the numbers alone still say a task is late", () => {
    const digits = dueDigits(
      task({ dueDate: "2026-11-18", dueTime: "08:00", overdue: true }),
      NOW,
      GROUP,
      READER,
    );

    expect(digits).toMatchObject({ text: "18/11", tone: "overdue" });
  });

  it("carries the year where it is not the one being read in", () => {
    const digits = dueDigits(task({ dueDate: "2027-01-04" }), NOW, GROUP, READER);

    expect(digits?.text).toBe("4/1/27");
  });
});

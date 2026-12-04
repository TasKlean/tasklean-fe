import { describe, expect, it } from "vitest";
import { dueDigits, dueLabel, dueSpelled } from "@/lib/tasks/due/due";
import type { Task } from "@/lib/tasks/tasks/tasks.types";

const ZONE = "Europe/Ljubljana";
const NOW = new Date("2026-11-21T09:00:00Z");

const NO_TIME = "2026-11-21T22:59:00";

function task(fields: Partial<Task>): Task {
  return { uid: "t1", ...fields };
}

describe("dueLabel", () => {
  it("says nothing for a task nobody put a date on", () => {
    expect(dueLabel(task({}), NOW, ZONE)).toBeNull();
  });

  it("takes the backend's own verdict rather than comparing the dates again", () => {
    const label = dueLabel(task({ nextDueDate: "2026-11-21T08:00:00", overdue: true }), NOW, ZONE);

    expect(label).toMatchObject({ text: "Overdue (21 Nov, 09:00)", tone: "overdue" });
  });

  it("names today rather than dating it, and says the hour it is due by", () => {
    const label = dueLabel(task({ nextDueDate: "2026-11-21T18:00:00" }), NOW, ZONE);

    expect(label).toMatchObject({ text: "Due today (19:00)", tone: "soon" });
  });

  it("names tomorrow, with the date and the time behind the word", () => {
    const label = dueLabel(task({ nextDueDate: "2026-11-22T07:00:00" }), NOW, ZONE);

    expect(label).toMatchObject({ text: "Due tomorrow (22 Nov, 08:00)", tone: "soon" });
  });

  it("dates anything further off, with the time after the date", () => {
    const label = dueLabel(task({ nextDueDate: "2026-11-28T07:00:00" }), NOW, ZONE);

    expect(label).toMatchObject({ text: "Due 28 Nov, 08:00", tone: "later" });
  });

  it("says no time for a task saved as a day, which is stored as the end of it", () => {
    expect(dueLabel(task({ nextDueDate: NO_TIME }), NOW, ZONE)?.text).toBe("Due today");
    expect(dueLabel(task({ nextDueDate: "2026-11-27T22:59:00" }), NOW, ZONE)?.text).toBe(
      "Due 27 Nov",
    );
    expect(dueLabel(task({ nextDueDate: NO_TIME, overdue: true }), NOW, ZONE)?.text).toBe(
      "Overdue (21 Nov)",
    );
  });

  it("reads 23:30 UTC on the 21st as the 22nd, the reader's day rather than the server's", () => {
    const label = dueLabel(task({ nextDueDate: "2026-11-21T23:30:00" }), NOW, ZONE);

    expect(label?.text).toMatch(/^Due tomorrow/);
  });
});

describe("dueSpelled", () => {
  it("says nothing for a task nobody put a date on", () => {
    expect(dueSpelled(task({}), NOW, ZONE)).toBeNull();
  });

  it("names today and tomorrow and keeps the time beside the word", () => {
    expect(dueSpelled(task({ nextDueDate: "2026-11-21T17:00:00" }), NOW, ZONE)).toMatchObject({
      text: "Today, 18:00",
      tone: "soon",
      title: "21 November",
    });

    expect(dueSpelled(task({ nextDueDate: "2026-11-22T07:00:00" }), NOW, ZONE)).toMatchObject({
      text: "Tomorrow, 08:00",
      tone: "soon",
      title: "22 November",
    });
  });

  it("names the day alone where no time was typed", () => {
    expect(dueSpelled(task({ nextDueDate: NO_TIME }), NOW, ZONE)).toMatchObject({ text: "Today" });
  });

  it("spells any other day out, putting the time it cannot show in the title", () => {
    const spelled = dueSpelled(task({ nextDueDate: "2026-12-02T07:00:00" }), NOW, ZONE);

    expect(spelled).toMatchObject({ text: "2 December", tone: "later", title: "Due 2 Dec, 08:00" });
  });

  it("names the axis instead where the words are the whole date", () => {
    const spelled = dueSpelled(task({ nextDueDate: "2026-12-02T22:59:00" }), NOW, ZONE);

    expect(spelled).toMatchObject({ text: "2 December", title: "Due date" });
  });

  it("keeps the date on a task that is late, which is how late it is", () => {
    const spelled = dueSpelled(
      task({ nextDueDate: "2026-11-21T08:00:00", overdue: true }),
      NOW,
      ZONE,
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
    expect(dueDigits(task({}), NOW, ZONE)).toBeNull();
  });

  it("dates a task in digits, keeping the wording as the title", () => {
    const digits = dueDigits(task({ nextDueDate: "2026-11-22T07:00:00" }), NOW, ZONE);

    expect(digits).toMatchObject({
      text: "22/11",
      tone: "soon",
      title: "Due tomorrow (22 Nov, 08:00)",
    });
  });

  it("shows the time instead of the date for a task due today", () => {
    const digits = dueDigits(task({ nextDueDate: "2026-11-21T18:00:00" }), NOW, ZONE);

    expect(digits).toMatchObject({ text: "19:00", title: "Due today (19:00)" });
  });

  it("keeps the date for today where nobody typed a time", () => {
    expect(dueDigits(task({ nextDueDate: NO_TIME }), NOW, ZONE)).toMatchObject({
      text: "21/11",
      title: "Due today",
    });
  });

  it("still shows the hour on a task already late today", () => {
    const digits = dueDigits(
      task({ nextDueDate: "2026-11-21T06:00:00", overdue: true }),
      NOW,
      ZONE,
    );

    expect(digits).toMatchObject({
      text: "07:00",
      tone: "overdue",
      title: "Overdue (21 Nov, 07:00)",
    });
  });

  it("carries the tone, so the numbers alone still say a task is late", () => {
    const digits = dueDigits(
      task({ nextDueDate: "2026-11-20T08:00:00", overdue: true }),
      NOW,
      ZONE,
    );

    expect(digits).toMatchObject({ text: "20/11", tone: "overdue" });
  });

  it("reads the day the reader's own zone is on, not the server's", () => {
    const digits = dueDigits(task({ nextDueDate: "2026-11-22T23:30:00" }), NOW, "Pacific/Auckland");

    expect(digits?.text).toBe("23/11");
  });
});

import { describe, expect, it } from "vitest";
import {
  canRecordRound,
  canSkipRound,
  outcomeLabel,
  recordedLine,
  roundAlreadyDone,
} from "@/lib/tasks/completions/completions.helpers";
import type { TaskCompletion } from "@/lib/tasks/completions/completions.types";
import type { Task } from "@/lib/tasks/tasks/tasks.types";

const GROUP = "Europe/Ljubljana";
const READER = "Europe/Ljubljana";
const BEHIND = "America/Denver";

// Midday, so a day either side is unambiguous in the zone above.
const NOW = new Date("2026-03-10T11:00:00Z");

describe("recordedLine", () => {
  it("names the day a repeating task comes round again", () => {
    const completion: TaskCompletion = {
      taskStatus: "TODO",
      taskDueDate: "2026-03-17",
      taskDueTime: "09:00",
    };

    expect(recordedLine(completion, NOW, GROUP, READER)).toBe(
      "Marked done. It comes round again on 17 Mar.",
    );
  });

  it("names a day with no time on the household's own calendar", () => {
    const completion: TaskCompletion = { taskStatus: "TODO", taskDueDate: "2026-03-17" };

    expect(recordedLine(completion, NOW, GROUP, BEHIND)).toBe(
      "Marked done. It comes round again on 17 Mar.",
    );
  });

  it("says tomorrow rather than dating it", () => {
    const completion: TaskCompletion = {
      taskStatus: "TODO",
      taskDueDate: "2026-03-11",
      taskDueTime: "09:00",
    };

    expect(recordedLine(completion, NOW, GROUP, READER)).toBe(
      "Marked done. It comes round again tomorrow.",
    );
  });

  it("says a one-off is finished, which has no next round", () => {
    const completion: TaskCompletion = { taskStatus: "COMPLETED", taskDueDate: undefined };

    expect(recordedLine(completion, NOW, GROUP, READER)).toBe(
      "Marked done. This task is finished.",
    );
  });

  it("reads a timed round on the reader's own clock, not the household's", () => {
    // 01:00 on the 11th where the household is, which is still the 10th for a
    // reader eight hours behind it.
    const completion: TaskCompletion = {
      taskStatus: "TODO",
      taskDueDate: "2026-03-11",
      taskDueTime: "01:00",
    };

    expect(recordedLine(completion, NOW, GROUP, READER)).toBe(
      "Marked done. It comes round again tomorrow.",
    );
    expect(recordedLine(completion, NOW, GROUP, BEHIND)).toBe(
      "Marked done. It comes round again today.",
    );
  });
});

describe("canRecordRound", () => {
  it("offers a repeating task its next round, which is back to TODO", () => {
    expect(canRecordRound({ status: "TODO", dueDate: "2026-03-17" })).toBe(true);
  });

  it("offers nothing on a one-off that is done, which stays COMPLETED", () => {
    expect(canRecordRound({ status: "COMPLETED" })).toBe(false);
  });

  it("offers nothing on an archived task", () => {
    expect(canRecordRound({ status: "ARCHIVED" })).toBe(false);
  });

  it("offers a task whose status never arrived, the press handling its own refusal", () => {
    expect(canRecordRound({})).toBe(true);
  });
});

describe("outcomeLabel", () => {
  it.each([
    ["DONE", "Done"],
    ["SKIPPED", "Skipped"],
    ["MISSED", "Missed"],
  ] as const)("words %s", (outcome, said) => {
    expect(outcomeLabel(outcome)).toBe(said);
  });

  it("reads a round with no outcome as done, which is what recording one is", () => {
    expect(outcomeLabel(undefined)).toBe("Done");
  });
});

describe("canSkipRound", () => {
  it("skips a round that is due or overdue", () => {
    expect(canSkipRound({ dueDate: "2026-03-10" }, NOW, GROUP)).toBe(true);
    expect(canSkipRound({ dueDate: "2026-03-01" }, NOW, GROUP)).toBe(true);
  });

  it("skips an undated task, which the endpoint lets through", () => {
    expect(canSkipRound({}, NOW, GROUP)).toBe(true);
  });

  it("refuses a round still ahead, which doing one early is allowed for", () => {
    expect(canSkipRound({ dueDate: "2026-03-11" }, NOW, GROUP)).toBe(false);
  });

  it("refuses a task with no round left at all", () => {
    expect(canSkipRound({ status: "ARCHIVED" }, NOW, GROUP)).toBe(false);
    expect(canSkipRound({ status: "COMPLETED" }, NOW, GROUP)).toBe(false);
  });
});

describe("roundAlreadyDone", () => {
  const ahead: Task = { status: "TODO", dueDate: "2026-03-17" };
  const round = (dueDate: string): TaskCompletion[] => [{ uid: "c1", outcome: "DONE", dueDate }];

  it("names the round standing in the way of the next one", () => {
    expect(roundAlreadyDone(ahead, round("2026-03-14"), NOW, GROUP)).toBe("14 Mar");
  });

  it("takes a round recorded for today as still in hand", () => {
    expect(roundAlreadyDone(ahead, round("2026-03-10"), NOW, GROUP)).toBe("10 Mar");
  });

  it("lets the next round be recorded once that one has passed", () => {
    expect(roundAlreadyDone(ahead, round("2026-03-09"), NOW, GROUP)).toBeNull();
  });

  it("holds nothing back on a task that is due today", () => {
    const due: Task = { status: "TODO", dueDate: "2026-03-10" };

    expect(roundAlreadyDone(due, round("2026-03-10"), NOW, GROUP)).toBeNull();
  });

  it("holds nothing back on a task nobody has recorded", () => {
    expect(roundAlreadyDone(ahead, [], NOW, GROUP)).toBeNull();
  });
});

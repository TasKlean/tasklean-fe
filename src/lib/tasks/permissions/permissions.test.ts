import { describe, expect, it } from "vitest";
import {
  assignedElsewhere,
  canArchiveTask,
  canClaimTask,
  canEditTask,
  canNudgeTask,
  canUndoRound,
  isUnclaimed,
} from "@/lib/tasks/permissions/permissions";
import type { TaskCompletion } from "@/lib/tasks/completions/completions.types";
import type { Task } from "@/lib/tasks/tasks/tasks.types";

const MINE = "member-1";
const THEIRS = "member-2";

function task(overrides: Partial<Task> = {}): Task {
  return { uid: "task-1", createdBy: { memberUid: THEIRS }, ...overrides };
}

describe("canEditTask", () => {
  it("lets an admin tidy up after anybody", () => {
    expect(canEditTask(task(), MINE, "GROUP_ADMIN")).toBe(true);
  });

  it("lets the author change their own task", () => {
    expect(canEditTask(task({ createdBy: { memberUid: MINE } }), MINE, "GROUP_MEMBER")).toBe(true);
  });

  it("refuses a member somebody else's task", () => {
    expect(canEditTask(task(), MINE, "GROUP_MEMBER")).toBe(false);
  });

  it("refuses a member a task whose author the response did not name", () => {
    expect(canEditTask(task({ createdBy: undefined }), MINE, "GROUP_MEMBER")).toBe(false);
  });

  it("refuses a member whose own membership is unknown, rather than matching on nothing", () => {
    expect(canEditTask(task({ createdBy: undefined }), null, "GROUP_MEMBER")).toBe(false);
  });
});

describe("canArchiveTask", () => {
  it("lets the author and an admin retire a live task", () => {
    expect(canArchiveTask(task({ createdBy: { memberUid: MINE } }), MINE, "GROUP_MEMBER")).toBe(
      true,
    );
    expect(canArchiveTask(task(), MINE, "GROUP_ADMIN")).toBe(true);
  });

  it("refuses a member somebody else's task, as editing it does", () => {
    expect(canArchiveTask(task(), MINE, "GROUP_MEMBER")).toBe(false);
  });

  it("refuses one already archived, where a second press would do nothing", () => {
    expect(canArchiveTask(task({ status: "ARCHIVED" }), MINE, "GROUP_ADMIN")).toBe(false);
  });
});

describe("canClaimTask", () => {
  it("offers a task nobody holds to anybody", () => {
    expect(canClaimTask(task({ status: "TODO" }))).toBe(true);
  });

  it("refuses one somebody already holds, the reader included", () => {
    expect(canClaimTask(task({ assignedTo: { memberUid: MINE } }))).toBe(false);
  });

  it("refuses a finished or archived task, which the endpoint would still take", () => {
    expect(canClaimTask(task({ status: "COMPLETED" }))).toBe(false);
    expect(canClaimTask(task({ status: "ARCHIVED" }))).toBe(false);
  });
});

describe("isUnclaimed", () => {
  it.each([undefined, {}])("counts %j as nobody holding it", (assignedTo) => {
    expect(isUnclaimed(task({ assignedTo }))).toBe(true);
  });

  it("counts a named membership as taken", () => {
    expect(isUnclaimed(task({ assignedTo: { memberUid: THEIRS } }))).toBe(false);
  });
});

describe("assignedElsewhere", () => {
  it("counts a task assigned to another member as theirs", () => {
    expect(assignedElsewhere(task({ assignedTo: { memberUid: THEIRS } }), MINE)).toBe(true);
  });

  it("counts the reader's own task as theirs to record", () => {
    expect(assignedElsewhere(task({ assignedTo: { memberUid: MINE } }), MINE)).toBe(false);
  });

  it.each([undefined, {}])("counts %j as anybody's, recording it being the claim", (assignedTo) => {
    expect(assignedElsewhere(task({ assignedTo }), MINE)).toBe(false);
  });

  it("blocks a reader whose own membership is unknown, where every assignee is somebody else", () => {
    expect(assignedElsewhere(task({ assignedTo: { memberUid: THEIRS } }), null)).toBe(true);
  });
});

describe("canUndoRound", () => {
  const mine: TaskCompletion = { uid: "c9", attributedTo: { memberUid: MINE } };
  const theirs: TaskCompletion = { uid: "c9", attributedTo: { memberUid: THEIRS } };

  it("lets the member it is attributed to take the newest round back", () => {
    expect(canUndoRound(task(), mine, "c9", MINE, "GROUP_MEMBER")).toBe(true);
  });

  it("lets an admin take back a round that is somebody else's", () => {
    expect(canUndoRound(task(), theirs, "c9", MINE, "GROUP_ADMIN")).toBe(true);
  });

  it("refuses a member a round that is not theirs", () => {
    expect(canUndoRound(task(), theirs, "c9", MINE, "GROUP_MEMBER")).toBe(false);
  });

  it("refuses every round on an archived task, the newest included", () => {
    expect(canUndoRound(task({ status: "ARCHIVED" }), mine, "c9", MINE, "GROUP_ADMIN")).toBe(false);
  });

  it("refuses a round that is not the newest", () => {
    expect(canUndoRound(task(), mine, "c10", MINE, "GROUP_ADMIN")).toBe(false);
  });

  it("refuses a round the payload did not name", () => {
    expect(
      canUndoRound(task(), { attributedTo: { memberUid: MINE } }, null, MINE, "GROUP_ADMIN"),
    ).toBe(false);
  });

  it("refuses a member a round attributed to nobody", () => {
    expect(canUndoRound(task(), { uid: "c9" }, "c9", MINE, "GROUP_MEMBER")).toBe(false);
  });
});

describe("canNudgeTask", () => {
  const held = (overrides: Partial<Task> = {}) =>
    task({ assignedTo: { memberUid: THEIRS }, status: "TODO", ...overrides });

  it("lets any member tell whoever is holding a task", () => {
    expect(canNudgeTask(held(), MINE)).toBe(true);
  });

  it("refuses a task nobody holds, which the endpoint answers TASK_NOT_ASSIGNED", () => {
    expect(canNudgeTask(task({ status: "TODO" }), MINE)).toBe(false);
  });

  it("refuses the reader their own task, which answers TASK_NUDGE_SELF", () => {
    expect(canNudgeTask(held({ assignedTo: { memberUid: MINE } }), MINE)).toBe(false);
  });

  it("refuses a task that is not waiting, which answers TASK_NOT_OPEN", () => {
    expect(canNudgeTask(held({ status: "COMPLETED" }), MINE)).toBe(false);
    expect(canNudgeTask(held({ status: "ARCHIVED" }), MINE)).toBe(false);
  });

  it("takes a task in progress, which is the endpoint's other open status", () => {
    expect(canNudgeTask(held({ status: "IN_PROGRESS" }), MINE)).toBe(true);
  });

  it("draws the press for a reader it cannot place, the endpoint being the authority", () => {
    expect(canNudgeTask(held(), null)).toBe(true);
  });
});

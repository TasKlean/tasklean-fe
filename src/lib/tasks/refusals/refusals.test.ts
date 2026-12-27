import { describe, expect, it } from "vitest";
import { ApiError } from "@/lib/api/errors";
import {
  claimRefusalMessage,
  completionRefusalMessage,
  nudgeRefusalMessage,
  taskGoneMessage,
  taskFieldRefusal,
  taskNotYoursMessage,
  taskRefusalMessage,
  undoRefusalMessage,
} from "@/lib/tasks/refusals/refusals";

describe("taskNotYoursMessage", () => {
  it("says who may change it, since Spring's own line names nothing", () => {
    expect(taskNotYoursMessage(new ApiError(403, "Access denied"))).toBe(
      "This task is not yours to change. Its author or an admin can.",
    );
  });

  it.each([401, 404, 409, 500])("passes %i to the generic line", (status) => {
    expect(taskNotYoursMessage(new ApiError(status, "no"))).toBeNull();
  });

  it("passes anything that is not an ApiError", () => {
    expect(taskNotYoursMessage(new Error("offline"))).toBeNull();
  });
});

describe("taskGoneMessage", () => {
  it("reports a task somebody else removed", () => {
    expect(taskGoneMessage(new ApiError(404, "Task not found"))).toBe(
      "That task has been removed. Refresh to see what is left.",
    );
  });

  it.each([403, 409])("passes %i to the generic line", (status) => {
    expect(taskGoneMessage(new ApiError(status, "no"))).toBeNull();
  });

  it.each(["Assigned member not found", "Default assignee not found"])(
    "leaves %s to the field it is about, rather than saying the task is gone",
    (message) => {
      expect(taskGoneMessage(new ApiError(404, message))).toBeNull();
    },
  );
});

describe("taskFieldRefusal", () => {
  it.each([
    ["Assigned member not found", "assignedToUid"],
    ["Default assignee not found", "defaultAssigneeUid"],
  ])("blames %s on its own picker, the 404 carrying no code", (message, field) => {
    expect(taskFieldRefusal(new ApiError(404, message))).toEqual({
      [field]: "That member is not in this group any more.",
    });
  });

  it("blames a past due date on its own field, which that 400 carries a code for", () => {
    const error = new ApiError(400, "A due date cannot be in the past", null, "TASK_DUE_DATE_PAST");

    expect(taskFieldRefusal(error)).toEqual({ dueDate: "A due date cannot be in the past." });
  });

  it("passes the task's own 404, which is not about a field", () => {
    expect(taskFieldRefusal(new ApiError(404, "Task not found"))).toBeNull();
  });

  it.each([403, 409])("passes %i, which never names a picker", (status) => {
    expect(taskFieldRefusal(new ApiError(status, "Default assignee not found"))).toBeNull();
  });

  it("passes a 400 with no code, which names no field either", () => {
    expect(taskFieldRefusal(new ApiError(400, "A task that repeats needs a date"))).toBeNull();
  });
});

describe("taskRefusalMessage", () => {
  it.each([
    [403, "This task is not yours to change. Its author or an admin can."],
    [404, "That task has been removed. Refresh to see what is left."],
  ])("phrases %i", (status, message) => {
    expect(taskRefusalMessage(new ApiError(status, "no"))).toBe(message);
  });

  it("leaves anything else to the generic line", () => {
    expect(taskRefusalMessage(new ApiError(500, "boom"))).toBeNull();
  });
});

describe("completionRefusalMessage", () => {
  it("says a round nobody could have missed yet is not due, which is only ever a skip", () => {
    const error = new ApiError(409, "This task is not due yet", null, "TASK_ROUND_NOT_DUE");

    expect(completionRefusalMessage(error)).toBe(
      "Not due yet. You can record this on the day it is due.",
    );
  });

  it("says a task has already been run ahead, which is the double tap", () => {
    const error = new ApiError(409, "done ahead", null, "TASK_ROUND_ALREADY_AHEAD");

    expect(completionRefusalMessage(error)).toBe(
      "This task has already been done ahead of schedule. The next round can be recorded once this one is over.",
    );
  });

  it.each([
    ["TASK_INSTANCE_ALREADY_RECORDED", "already recorded"],
    ["TASK_PHOTO_PROOF_REQUIRED", "needs a photo"],
    ["TASK_ARCHIVED", "archived"],
  ])("phrases %s", (code, says) => {
    expect(completionRefusalMessage(new ApiError(409, "no", null, code))).toContain(says);
  });

  it("says a 403 is somebody else's task, not one you may not change", () => {
    expect(completionRefusalMessage(new ApiError(403, "Access denied"))).toBe(
      "This task is assigned to somebody else.",
    );
  });

  it("passes a 409 carrying a code nothing here knows", () => {
    expect(
      completionRefusalMessage(new ApiError(409, "no", null, "TASK_SOMETHING_NEW")),
    ).toBeNull();
  });

  it("reports a task that is gone, which a press can still run into", () => {
    expect(completionRefusalMessage(new ApiError(404, "Task not found"))).toContain("removed");
  });
});

describe("claimRefusalMessage", () => {
  it("says somebody got there first, which is the one refusal a claim has", () => {
    expect(claimRefusalMessage(new ApiError(409, "no", null, "TASK_ALREADY_ASSIGNED"))).toContain(
      "taken this task already",
    );
  });

  it("reports a task that is gone, a stale board being how a claim is pressed", () => {
    expect(claimRefusalMessage(new ApiError(404, "Task not found"))).toContain("removed");
  });

  it("passes a 403 to the generic line, which here is not being in the group", () => {
    expect(claimRefusalMessage(new ApiError(403, "Access denied"))).toBeNull();
  });

  it("passes anything that is not a refusal of ours", () => {
    expect(claimRefusalMessage(new Error("offline"))).toBeNull();
  });
});

describe("undoRefusalMessage", () => {
  it("says an archived task's history cannot be changed", () => {
    expect(
      undoRefusalMessage(
        new ApiError(409, "An entry on an archived chore cannot be undone", null, "TASK_ARCHIVED"),
      ),
    ).toBe("This task is archived, so its history can no longer be changed.");
  });

  it("reads archived before not-latest, as the endpoint judges them", () => {
    const archived = new ApiError(409, "nope", null, "TASK_ARCHIVED");

    expect(undoRefusalMessage(archived)).not.toContain("newest");
  });

  it("says only the newest round goes", () => {
    expect(undoRefusalMessage(new ApiError(409, "nope", null, "TASK_COMPLETION_NOT_LATEST"))).toBe(
      "Only the newest round can be undone. Refresh to see what has been recorded since.",
    );
  });

  it("names who may undo one, which the backend's own line does not", () => {
    expect(undoRefusalMessage(new ApiError(403, "Access denied"))).toBe(
      "This round is not yours to undo. Whoever recorded it, or an admin, can.",
    );
  });

  it("blames the round for a 404, never the task", () => {
    expect(undoRefusalMessage(new ApiError(404, "Task completion not found"))).toBe(
      "That round has already been undone. Refresh to see the history as it is now.",
    );
  });

  it("leaves a 409 it has no words for to the generic line", () => {
    expect(undoRefusalMessage(new ApiError(409, "nope"))).toBeNull();
    expect(undoRefusalMessage(new ApiError(500, "boom"))).toBeNull();
  });
});

describe("nudgeRefusalMessage", () => {
  it.each([
    ["TASK_NOT_ASSIGNED", "Nobody holds this task yet"],
    ["TASK_NOT_OPEN", "not waiting to be done"],
    ["TASK_NUDGE_SELF", "yours already"],
  ])("phrases %s, which means the task moved under the reader", (code, said) => {
    expect(nudgeRefusalMessage(new ApiError(409, "no", null, code))).toContain(said);
  });

  it("says when the cooldown is up, never that there were too many attempts", () => {
    const said = nudgeRefusalMessage(new ApiError(429, "Too many requests", 2880));

    expect(said).toBe("You can nudge again in 48 minutes.");
    expect(said).not.toContain("Too many");
  });

  it("says one minute without a plural", () => {
    expect(nudgeRefusalMessage(new ApiError(429, "no", 60))).toBe(
      "You can nudge again in 1 minute.",
    );
  });

  it("stays vague where Retry-After said nothing useful", () => {
    expect(nudgeRefusalMessage(new ApiError(429, "no", null))).toBe("You can nudge again shortly.");
    expect(nudgeRefusalMessage(new ApiError(429, "no", 30))).toBe("You can nudge again shortly.");
  });

  it("reports a task that is gone, a stale board being how a nudge is pressed", () => {
    expect(nudgeRefusalMessage(new ApiError(404, "Task not found"))).toContain("removed");
  });

  it("passes a 403 to the generic line, which here is not being in the group", () => {
    expect(nudgeRefusalMessage(new ApiError(403, "Access denied"))).toBeNull();
  });

  it("passes anything that is not a refusal of ours", () => {
    expect(nudgeRefusalMessage(new Error("offline"))).toBeNull();
  });
});

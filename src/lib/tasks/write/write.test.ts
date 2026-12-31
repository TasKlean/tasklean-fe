import { describe, expect, it } from "vitest";
import { readDue } from "@/lib/tasks/due/moment/moment";
import { dueFields, taskValues, taskWriteRequest } from "@/lib/tasks/write/write";
import { parseTask } from "@/lib/validation/forms/task.schema/task.schema";
import type { TaskFields } from "@/lib/validation/forms/task.schema/task.schema";

const GROUP = "Europe/Ljubljana";
const READER = "Europe/Ljubljana";
const BEHIND = "America/Denver";

function fields(overrides: Partial<TaskFields> = {}): TaskFields {
  return {
    name: "Mop the floor",
    description: undefined,
    priority: "MEDIUM",
    categoryUid: undefined,
    tagNames: [],
    assignedToUid: undefined,
    dueDate: undefined,
    dueTime: undefined,
    recurrenceType: undefined,
    estimatedTimeMinutes: undefined,
    requiresPhotoProof: false,
    photoUid: undefined,
    ...overrides,
  };
}

describe("taskWriteRequest", () => {
  it("sends a day with no time as the day alone, the end of it being the backend's rule", () => {
    const body = taskWriteRequest(fields({ dueDate: "2026-01-15" }), READER, GROUP);

    expect(body).toMatchObject({ dueDate: "2026-01-15" });
    expect(body.dueTime).toBeUndefined();
  });

  it("sends a typed time as the household's own wall clock", () => {
    const body = taskWriteRequest(
      fields({ dueDate: "2026-01-15", dueTime: "09:00" }),
      READER,
      GROUP,
    );

    expect(body).toMatchObject({ dueDate: "2026-01-15", dueTime: "09:00" });
  });

  it("converts a time typed in another zone onto the household's clock", () => {
    const body = taskWriteRequest(
      fields({ dueDate: "2026-01-15", dueTime: "09:00" }),
      BEHIND,
      GROUP,
    );

    expect(body).toMatchObject({ dueDate: "2026-01-15", dueTime: "17:00" });
  });

  it("carries a conversion that crosses midnight onto the household's next day", () => {
    const body = taskWriteRequest(
      fields({ dueDate: "2026-01-15", dueTime: "20:00" }),
      BEHIND,
      GROUP,
    );

    expect(body).toMatchObject({ dueDate: "2026-01-16", dueTime: "04:00" });
  });

  it("uses the offset in force on the day itself, not the one in force today", () => {
    // The two zones change their clocks on different dates, so in late March
    // the gap is seven hours where in July it is eight.
    const march = taskWriteRequest(
      fields({ dueDate: "2026-03-20", dueTime: "09:00" }),
      BEHIND,
      GROUP,
    );
    const july = taskWriteRequest(
      fields({ dueDate: "2026-07-15", dueTime: "09:00" }),
      BEHIND,
      GROUP,
    );

    expect(march).toMatchObject({ dueDate: "2026-03-20", dueTime: "16:00" });
    expect(july).toMatchObject({ dueDate: "2026-07-15", dueTime: "17:00" });
  });

  it("omits the due date entirely when none was given", () => {
    const body = taskWriteRequest(fields(), READER, GROUP);

    expect(body.dueDate).toBeUndefined();
    expect(body.dueTime).toBeUndefined();
  });

  it("drops a time with no day rather than sending a pair the endpoint refuses", () => {
    const body = taskWriteRequest(fields({ dueTime: "09:00" }), READER, GROUP);

    expect(body.dueDate).toBeUndefined();
    expect(body.dueTime).toBeUndefined();
  });

  it("carries every field the task will then have, since a save replaces it", () => {
    const body = taskWriteRequest(
      fields({
        description: "Kitchen and hall",
        categoryUid: "c-4",
        tagNames: ["weekly"],
        assignedToUid: "member-1",
        recurrenceType: "WEEKLY",
        dueDate: "2026-01-15",
        estimatedTimeMinutes: 30,
        requiresPhotoProof: true,
        photoUid: "upload-1",
      }),
      READER,
      GROUP,
    );

    expect(body).toMatchObject({
      name: "Mop the floor",
      priority: "MEDIUM",
      description: "Kitchen and hall",
      categoryUid: "c-4",
      tagNames: ["weekly"],
      assignedToUid: "member-1",
      recurrenceType: "WEEKLY",
      estimatedTimeMinutes: 30,
      requiresPhotoProof: true,
      photoUid: "upload-1",
    });
  });
});

describe("dueFields", () => {
  it("reads a stored moment back on the reader's own clock", () => {
    expect(dueFields(readDue("2026-01-15", "09:00", GROUP), READER)).toEqual({
      date: "2026-01-15",
      time: "09:00",
    });

    expect(dueFields(readDue("2026-01-15", "09:00", GROUP), BEHIND)).toEqual({
      date: "2026-01-15",
      time: "01:00",
    });
  });

  it("keeps a day with no time on the household's own calendar", () => {
    expect(dueFields(readDue("2026-01-15", undefined, GROUP), BEHIND)).toEqual({
      date: "2026-01-15",
      time: "",
    });
  });

  it("reads a summer moment in summer time", () => {
    expect(dueFields(readDue("2026-07-15", "09:00", GROUP), READER)).toEqual({
      date: "2026-07-15",
      time: "09:00",
    });
  });

  it("holds nothing for a task with no due date", () => {
    expect(dueFields(readDue(undefined, undefined, GROUP), READER)).toEqual({
      date: "",
      time: "",
    });
  });
});

describe("taskValues", () => {
  it("empties every field for a task that does not exist yet", () => {
    expect(taskValues(null, GROUP, READER)).toEqual({
      name: "",
      description: "",
      priority: "",
      categoryUid: "",
      tagNames: [],
      assignedToUid: "",
      defaultAssigneeUid: "",
      dueDate: "",
      dueTime: "",
      recurrenceType: "",
      estimatedTimeMinutes: "",
      requiresPhotoProof: false,
    });
  });

  it("fills the form from the task, in the reader's own zone", () => {
    const values = taskValues(
      {
        name: "Mop the floor",
        description: "Kitchen and hall",
        priority: "HIGH",
        categoryUid: "c-4",
        tags: [{ uid: "t-1", name: "weekly" }, { uid: "t-2" }],
        assignedTo: { memberUid: "member-1" },
        defaultAssignee: { memberUid: "member-2" },
        dueDate: "2026-01-15",
        dueTime: "09:00",
        recurrenceType: "WEEKLY",
        estimatedTimeMinutes: 30,
        requiresPhotoProof: true,
      },
      GROUP,
      READER,
    );

    expect(values).toEqual({
      name: "Mop the floor",
      description: "Kitchen and hall",
      priority: "HIGH",
      categoryUid: "c-4",
      tagNames: ["weekly"],
      assignedToUid: "member-1",
      defaultAssigneeUid: "member-2",
      dueDate: "2026-01-15",
      dueTime: "09:00",
      recurrenceType: "WEEKLY",
      estimatedTimeMinutes: "30",
      requiresPhotoProof: true,
    });
  });

  it("round-trips a task through the form without moving its due date", () => {
    for (const reader of [READER, BEHIND]) {
      const values = taskValues(
        { name: "Water plants", dueDate: "2026-07-15", dueTime: "09:00" },
        GROUP,
        reader,
      );
      const parsed = parseTask(values);

      expect(parsed.ok).toBe(true);
      if (parsed.ok) {
        expect(taskWriteRequest(parsed.values, reader, GROUP)).toMatchObject({
          dueDate: "2026-07-15",
          dueTime: "09:00",
        });
      }
    }
  });

  it("round-trips a day with no time, which no conversion may put one on", () => {
    const values = taskValues({ name: "Water plants", dueDate: "2026-03-30" }, GROUP, BEHIND);
    const parsed = parseTask(values);

    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      const body = taskWriteRequest(parsed.values, BEHIND, GROUP);

      expect(body).toMatchObject({ dueDate: "2026-03-30" });
      expect(body.dueTime).toBeUndefined();
    }
  });
});

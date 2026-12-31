// @vitest-environment jsdom

import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

type State = {
  error: string | null;
  savedUid: string | null;
  fieldErrors?: Record<string, string>;
  values?: unknown;
};

const createTaskAction = vi.fn<(previous: unknown, data: FormData) => Promise<State>>(async () => ({
  error: null,
  savedUid: "t9",
}));

const updateTaskAction = vi.fn<(previous: unknown, data: FormData) => Promise<State>>(async () => ({
  error: null,
  savedUid: "t1",
}));

const deleteTaskAction = vi.fn<(group: string, task: string) => Promise<{ error: string | null }>>(
  async () => ({ error: null }),
);

const createTaskTagAction = vi.fn<
  (
    group: string,
    name: string,
    color: string,
  ) => Promise<{ name: string | null; error: string | null }>
>(async (_group, name) => ({ name, error: null }));

vi.mock("@/app/(app)/app/groups/[uid]/actions/actions", () => ({
  createTaskAction: (previous: unknown, data: FormData) => createTaskAction(previous, data),
  updateTaskAction: (previous: unknown, data: FormData) => updateTaskAction(previous, data),
  deleteTaskAction: (group: string, task: string) => deleteTaskAction(group, task),
  createTaskTagAction: (group: string, name: string, color: string) =>
    createTaskTagAction(group, name, color),
}));

const router = { push: vi.fn(), replace: vi.fn() };

vi.mock("next/navigation", () => ({ useRouter: () => router }));

vi.mock("@/app/(app)/uploads/actions/actions", () => ({ requestUploadAction: vi.fn() }));

import { TaskEditor } from "@/components/app/group/board/task-panel/task-editor";
import { DEFAULT_SWATCH } from "@/lib/labels/palette/palette";
import { taskValues } from "@/lib/tasks/write/write";
import type { TaskValues } from "@/lib/validation/forms/task.schema/task.schema";

const ZONE = "Europe/Ljubljana";

const MEMBERS = [
  { memberUid: "m1", name: "Maja Novak", former: false, self: true },
  { memberUid: "m2", name: "Dan Kos", former: false, self: false },
  { memberUid: "m3", name: "Ana Horvat", former: true, self: false },
];

const CATEGORIES = [{ uid: "c-3", name: "Kitchen", color: "#43aa8b" }];
const TAGS = [{ uid: "t-9", name: "weekly", color: "#4d96ff" }];

const onSaved = vi.fn();
const onDiscard = vi.fn();

function editor(overrides: Partial<Parameters<typeof TaskEditor>[0]> = {}) {
  return render(
    <TaskEditor
      mode="create"
      groupUid="g1"
      values={taskValues(null, ZONE, ZONE)}
      photoUid={null}
      categories={CATEGORIES}
      tags={TAGS}
      members={MEMBERS}
      today="2026-03-10"
      byline={null}
      closeHref="/app/groups/g1"
      onDiscard={onDiscard}
      onSaved={onSaved}
      {...overrides}
    />,
  );
}

function posted(call: ReturnType<typeof vi.fn>): Record<string, string[]> {
  const data = call.mock.calls[0][1] as FormData;
  const fields: Record<string, string[]> = {};
  for (const [name, value] of data.entries()) {
    fields[name] = [...(fields[name] ?? []), String(value)];
  }
  return fields;
}

beforeEach(() => {
  createTaskAction.mockClear();
  updateTaskAction.mockClear();
  deleteTaskAction.mockClear();
  createTaskTagAction.mockClear();
  onSaved.mockClear();
  onDiscard.mockClear();
});

describe("TaskEditor", () => {
  it("leaves the panel on Cancel while creating, there being nothing to go back to", () => {
    editor();

    expect(screen.getByRole("link", { name: "Cancel" })).toHaveAttribute("href", "/app/groups/g1");
  });

  it("puts the facts back on Cancel while editing, which is the panel's own state", async () => {
    const user = userEvent.setup();
    editor({ mode: "edit", taskUid: "t1" });
    await user.click(screen.getAllByRole("button", { name: "Cancel" })[0]);

    expect(onDiscard).toHaveBeenCalled();
  });

  it("names itself a new task rather than an edit of one", () => {
    editor();

    expect(screen.getByRole("heading", { name: "New task" })).toBeVisible();
    expect(screen.getAllByRole("button", { name: "Add task" })).toHaveLength(2);
    // Nothing to go back to, the facts behind the form being the task's, so
    // the way out is the board's own link rather than a press.
    expect(screen.queryByRole("button", { name: "Cancel" })).toBeNull();
  });

  it("starts a new task empty, with no priority on it", () => {
    editor();

    expect(screen.getByLabelText(/^Task title/)).toHaveValue("");
    expect(screen.getByRole("radio", { name: "Medium" })).not.toBeChecked();
  });

  it("clears the priority on a second press, a radio having no way back off", async () => {
    const user = userEvent.setup();
    editor();
    await user.click(screen.getByRole("radio", { name: "High" }));
    await user.click(screen.getByRole("radio", { name: "High" }));

    expect(screen.getByRole("radio", { name: "High" })).not.toBeChecked();
  });

  it("will not create a task with no name", async () => {
    editor();
    await userEvent.click(screen.getAllByRole("button", { name: "Add task" })[1]);

    expect(createTaskAction).not.toHaveBeenCalled();
    expect(screen.getByText("Name this task.")).toBeVisible();
  });

  it("creates a task, naming the group it belongs to", async () => {
    editor();
    await userEvent.type(screen.getByLabelText(/^Task title/), "Mop the floor");
    await userEvent.click(screen.getAllByRole("button", { name: "Add task" })[1]);

    expect(posted(createTaskAction)).toMatchObject({
      groupUid: ["g1"],
      name: ["Mop the floor"],
    });
    expect(posted(createTaskAction).priority).toBeUndefined();
  });

  it("clears the time with the day, a time on its own being refused", async () => {
    editor({
      values: { ...taskValues(null, ZONE, ZONE), dueDate: "2026-01-15", dueTime: "09:00" },
    });

    expect(screen.getByRole("combobox", { name: /Due time/ })).toHaveTextContent("09:00");

    await userEvent.clear(screen.getByLabelText("Due date", { selector: "input" }));

    expect(screen.getByRole("combobox", { name: /Due time/ })).toHaveTextContent("No time");
  });

  it("posts every field on a save, because the endpoint replaces the whole task", async () => {
    const values: TaskValues = {
      name: "Mop the floor",
      description: "Kitchen and hall",
      priority: "HIGH",
      categoryUid: "c-3",
      tagNames: ["weekly"],
      assignedToUid: "m2",
      defaultAssigneeUid: "m1",
      dueDate: "2026-01-15",
      dueTime: "09:00",
      recurrenceType: "WEEKLY",
      estimatedTimeMinutes: "30",
      requiresPhotoProof: true,
    };

    editor({ mode: "edit", taskUid: "t1", values, photoUid: "upload-1" });
    await userEvent.click(screen.getAllByRole("button", { name: "Save changes" })[1]);

    expect(posted(updateTaskAction)).toEqual({
      groupUid: ["g1"],
      taskUid: ["t1"],
      photoUid: ["upload-1"],
      name: ["Mop the floor"],
      description: ["Kitchen and hall"],
      priority: ["HIGH"],
      categoryUid: ["c-3"],
      tagNames: ["weekly"],
      assignedToUid: ["m2"],
      defaultAssigneeUid: ["m1"],
      dueDate: ["2026-01-15"],
      dueTime: ["09:00"],
      recurrenceType: ["WEEKLY"],
      estimatedTimeMinutes: ["30"],
      requiresPhotoProof: ["on"],
    });
  });

  it("refuses a repeating task with no date, which the endpoint answers 400 with no code", async () => {
    editor({ values: { ...taskValues(null, ZONE, ZONE), name: "Bins", recurrenceType: "WEEKLY" } });
    await userEvent.click(screen.getAllByRole("button", { name: "Add task" })[1]);

    expect(createTaskAction).not.toHaveBeenCalled();
    expect(screen.getByText("A task that repeats needs a date to repeat from.")).toBeVisible();
  });

  it("tells the panel which task it saved, so the facts can come back", async () => {
    editor({ values: { ...taskValues(null, ZONE, ZONE), name: "Bins" } });
    await userEvent.click(screen.getAllByRole("button", { name: "Add task" })[1]);

    await waitFor(() => expect(onSaved).toHaveBeenCalledWith("t9"));
  });

  it("saves from the header too, the press sitting outside the form", async () => {
    editor({
      mode: "edit",
      taskUid: "t1",
      values: { ...taskValues(null, ZONE, ZONE), name: "Bins" },
    });
    await userEvent.click(screen.getAllByRole("button", { name: "Save changes" })[0]);

    await waitFor(() => expect(updateTaskAction).toHaveBeenCalled());
  });

  it("offers nobody who has left, since a task cannot be given to them", async () => {
    editor();
    await userEvent.click(screen.getByRole("combobox", { name: "Who this round is for" }));

    expect(screen.getByRole("option", { name: "Dan Kos" })).toBeVisible();
    expect(screen.queryByRole("option", { name: /Ana Horvat/ })).toBeNull();
  });

  it("offers the reader by name, carrying their membership rather than a token", async () => {
    editor();
    await userEvent.click(screen.getByRole("combobox", { name: "Who this round is for" }));
    await userEvent.click(screen.getByRole("option", { name: "Me (Maja Novak)" }));
    await userEvent.type(screen.getByLabelText(/^Task title/), "Mop the floor");
    await userEvent.click(screen.getAllByRole("button", { name: "Add task" })[1]);

    expect(posted(createTaskAction).assignedToUid).toEqual(["m1"]);
  });

  it("offers no owner picker where a task does not repeat, having no rounds to come", () => {
    editor();

    expect(screen.getByRole("combobox", { name: "Who this round is for" })).toBeVisible();
    expect(screen.queryByRole("combobox", { name: "Whose task this normally is" })).toBeNull();
  });

  it("fills the owner from the round while nobody has named one", async () => {
    editor({ values: { ...taskValues(null, ZONE, ZONE), name: "Bins", recurrenceType: "WEEKLY" } });
    await userEvent.click(screen.getByRole("combobox", { name: "Who this round is for" }));
    await userEvent.click(screen.getByRole("option", { name: "Dan Kos" }));

    expect(screen.getByRole("combobox", { name: "Whose task this normally is" })).toHaveTextContent(
      "Dan Kos",
    );
  });

  it("leaves an owner alone once one is picked, so a stand-in covers one round", async () => {
    editor({ values: { ...taskValues(null, ZONE, ZONE), name: "Bins", recurrenceType: "WEEKLY" } });

    await userEvent.click(screen.getByRole("combobox", { name: "Whose task this normally is" }));
    await userEvent.click(screen.getByRole("option", { name: "Me (Maja Novak)" }));

    await userEvent.click(screen.getByRole("combobox", { name: "Who this round is for" }));
    await userEvent.click(screen.getByRole("option", { name: "Dan Kos" }));

    expect(screen.getByRole("combobox", { name: "Whose task this normally is" })).toHaveTextContent(
      "Maja Novak",
    );
  });

  it("attaches a tag the household already has without making another", async () => {
    editor({ values: { ...taskValues(null, ZONE, ZONE), name: "Bins" } });
    await userEvent.click(screen.getByRole("button", { name: "Add tag" }));
    await userEvent.click(screen.getByRole("button", { name: /weekly/ }));
    await userEvent.click(screen.getAllByRole("button", { name: "Add task" })[1]);

    expect(createTaskTagAction).not.toHaveBeenCalled();
    expect(posted(createTaskAction).tagNames).toEqual(["weekly"]);
  });

  it("offers the group's own tags first, and focus lands on one", async () => {
    editor({ values: { ...taskValues(null, ZONE, ZONE), name: "Bins" } });
    await userEvent.click(screen.getByRole("button", { name: "Add tag" }));

    expect(screen.getByRole("button", { name: /weekly/ })).toHaveFocus();
  });

  it("stays open across adds, and a tag taken off comes back to the list", async () => {
    editor({ values: { ...taskValues(null, ZONE, ZONE), name: "Bins" } });
    await userEvent.click(screen.getByRole("button", { name: "Add tag" }));
    await userEvent.click(screen.getByRole("button", { name: "weekly" }));

    expect(screen.getByRole("button", { name: "Done" })).toBeVisible();
    expect(screen.queryByRole("button", { name: "weekly" })).toBeNull();

    await userEvent.click(screen.getByRole("button", { name: "Remove weekly" }));

    expect(screen.getByRole("button", { name: "weekly" })).toBeVisible();
  });

  it("makes a new tag with its colour before the task carries it", async () => {
    editor({ values: { ...taskValues(null, ZONE, ZONE), name: "Bins" } });
    await userEvent.click(screen.getByRole("button", { name: "Add tag" }));
    await userEvent.type(screen.getByLabelText("Tag name"), "downstairs");
    await userEvent.click(screen.getByRole("button", { name: "Create tag" }));

    await waitFor(() =>
      expect(createTaskTagAction).toHaveBeenCalledWith("g1", "downstairs", DEFAULT_SWATCH),
    );
  });

  it("posts a stretch picked off the presses", async () => {
    editor({ values: { ...taskValues(null, ZONE, ZONE), name: "Bins" } });
    await userEvent.click(screen.getByRole("button", { name: "45m" }));
    await userEvent.click(screen.getAllByRole("button", { name: "Add task" })[1]);

    expect(posted(createTaskAction).estimatedTimeMinutes).toEqual(["45"]);
  });

  it("reports a refused save where it was pressed", async () => {
    updateTaskAction.mockResolvedValueOnce({
      error: "This task is not yours to change. Its author or an admin can.",
      savedUid: null,
    });

    editor({
      mode: "edit",
      taskUid: "t1",
      values: { ...taskValues(null, ZONE, ZONE), name: "Bins" },
    });
    await userEvent.click(screen.getAllByRole("button", { name: "Save changes" })[1]);

    expect(await screen.findByRole("alert")).toHaveTextContent("not yours to change");
    expect(onSaved).not.toHaveBeenCalled();
  });
});

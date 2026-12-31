// @vitest-environment jsdom

import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

vi.mock("@/app/(app)/app/groups/[uid]/actions/actions", () => ({
  deleteTaskAction: vi.fn(),
  archiveTaskAction: vi.fn(),
  claimTaskAction: vi.fn(),
}));

import { TaskRow } from "@/components/app/group/board/task-row/task-row";
import type { Task } from "@/lib/tasks/tasks/tasks.types";

const ZONE = "Europe/Ljubljana";
const NOW = new Date("2026-03-10T09:00:00Z");
const HREF = "/app/groups/g1?task=t1";
const EDIT = "/app/groups/g1?task=t1&edit=1";

function row(task: Partial<Task>, canEdit = true, canClaim = false, canNudge = false) {
  return render(
    <ul>
      <TaskRow
        task={{ uid: "t1", name: "Mop the floor", status: "TODO", ...task }}
        category={undefined}
        href={HREF}
        editHref={EDIT}
        groupUid="g1"
        canEdit={canEdit}
        canClaim={canClaim}
        canNudge={canNudge}
        canArchive={canEdit}
        now={NOW}
        timeZone={ZONE}
        groupZone={ZONE}
      />
    </ul>,
  );
}

describe("TaskRow", () => {
  it("opens the task, which is a URL rather than a press", () => {
    row({});

    expect(screen.getByRole("link", { name: /Mop the floor/ })).toHaveAttribute("href", HREF);
  });

  it("carries the menu whoever is reading, every one of them being able to open it", () => {
    row({}, false);

    expect(screen.getByRole("button", { name: "More for Mop the floor" })).toBeInTheDocument();
  });

  it("dates a task in digits, the column having room for nothing else", () => {
    row({ dueDate: "2026-03-11", dueTime: "19:00" });

    expect(screen.getByText("11/3")).toBeInTheDocument();
    expect(screen.getAllByText(/Due tomorrow/).length).toBeGreaterThan(0);
  });

  it("shows the hour instead of the date on a task due today", () => {
    row({ dueDate: "2026-03-10", dueTime: "19:00" });

    expect(screen.getByText("19:00")).toBeInTheDocument();
    expect(screen.queryByText("10/3")).toBeNull();
    expect(screen.getAllByText(/Due today/).length).toBeGreaterThan(0);
  });

  it("keeps the date on a task due today that nobody put a time on", () => {
    row({ dueDate: "2026-03-10" });

    expect(screen.getByText("10/3")).toBeInTheDocument();
  });

  it("dates one in another year with that year, which a yearly task needs", () => {
    row({ dueDate: "2027-01-02", dueTime: "19:00" });

    expect(screen.getByText("2/1/27")).toBeInTheDocument();
  });

  it("says a task has to be photographed, which is otherwise only an icon", () => {
    row({ requiresPhotoProof: true });

    expect(screen.getAllByText("Photo proof").length).toBeGreaterThan(0);
  });

  it("says how often a task repeats, which is an icon alone on a phone", () => {
    row({ recurrenceType: "WEEKLY" });

    expect(screen.getAllByText("Every week").length).toBeGreaterThan(0);
  });

  it("says nothing about repeating for a task that does not", () => {
    row({});

    expect(screen.queryByText(/^Every/)).toBeNull();
  });

  it("names what each pill is, the pill itself carrying only the value", () => {
    row({ priority: "HIGH" });

    expect(screen.getByText("Status")).toBeInTheDocument();
    expect(screen.getByText("Priority")).toBeInTheDocument();
    expect(screen.getByText("Assigned to")).toBeInTheDocument();
  });
});

describe("TaskRow nudging", () => {
  const ANA = { memberUid: "m2", name: "Ana", lastName: "Kos" };

  it("makes the holder's own chip the press that tells them", () => {
    row({ assignedTo: ANA }, false, false, true);

    expect(
      screen.getByRole("button", { name: "Nudge Ana Kos about Mop the floor" }),
    ).toBeInTheDocument();
  });

  it("leaves the chip a chip where there is nobody to nudge", () => {
    row({ assignedTo: ANA });

    expect(screen.queryByRole("button", { name: /^Nudge/ })).toBeNull();
  });

  it("keeps the claim press where nobody holds it, the two never both being drawn", () => {
    row({ assignedTo: undefined }, false, true, true);

    expect(screen.getByRole("button", { name: "Claim Mop the floor" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /^Nudge/ })).toBeNull();
  });
});

describe("TaskRow claiming", () => {
  it("makes the pool chip the press that takes the task", () => {
    row({ assignedTo: undefined }, false, true);

    expect(screen.getByRole("button", { name: "Claim Mop the floor" })).toBeInTheDocument();
  });

  it("leaves a held task's chip as a chip", () => {
    row({ assignedTo: { memberUid: "m2", name: "Ana", lastName: "Kos" } });

    expect(screen.queryByRole("button", { name: /^Claim/ })).toBeNull();
  });
});

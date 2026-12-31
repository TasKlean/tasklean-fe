// @vitest-environment jsdom

import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

vi.mock("@/app/(app)/app/groups/[uid]/actions/actions", () => ({
  createTaskAction: vi.fn(async () => ({ error: null, savedUid: null })),
  updateTaskAction: vi.fn(async () => ({ error: null, savedUid: null })),
  deleteTaskAction: vi.fn(async () => ({ error: null })),
  archiveTaskAction: vi.fn(async () => ({ error: null })),
  completeTaskAction: vi.fn(async () => ({ error: null, done: null })),
  skipRoundAction: vi.fn(async () => ({ error: null })),
  undoRoundAction: vi.fn(async () => ({ error: null })),
  claimTaskAction: vi.fn(async () => ({ error: null })),
  loadRoundPageAction: vi.fn(async () => ({ error: null, page: null })),
  createTaskTagAction: vi.fn(async () => ({ error: null })),
}));

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), replace: vi.fn() }) }));

vi.mock("@/app/(app)/uploads/actions/actions", () => ({ requestUploadAction: vi.fn() }));

import type { OpenTaskFacts } from "@/app/(app)/app/groups/[uid]/page.helpers";
import { BoardPanels } from "@/components/app/group/board/board-content/board-panels";
import type { RoundPage, TaskCompletion } from "@/lib/tasks/completions/completions.types";
import { boardHrefs, boardRequest, taskQuery } from "@/lib/tasks/filter/filter";
import type { TaskSearchParams } from "@/lib/tasks/filter/filter.types";
import type { Task } from "@/lib/tasks/tasks/tasks.types";

const NOW = new Date("2026-03-10T11:00:00Z");

const ZONE = "Europe/Ljubljana";

const PATH = "/app/groups/g1";

const TASK: Task = {
  uid: "t1",
  name: "Mop the floor",
  status: "TODO",
  groupUid: "g1",
  createdBy: { memberUid: "m1", name: "Maja", lastName: "Novak" },
};

const ROUND: TaskCompletion = {
  uid: "c9",
  outcome: "DONE",
  dateCompleted: "2026-03-10T09:30:00",
  minutes: 30,
  attributedTo: { memberUid: "m1", name: "Maja", lastName: "Novak" },
};

const HISTORY: RoundPage = { rounds: [ROUND], total: 1, nextCursor: null };

const FACTS: OpenTaskFacts = {
  editable: true,
  heldBy: null,
  doneFor: null,
  skippable: true,
  newestUid: "c9",
  undoable: true,
};

function panels(
  asked: TaskSearchParams,
  overrides: Partial<React.ComponentProps<typeof BoardPanels>> = {},
) {
  const query = taskQuery(asked);
  const request = boardRequest(asked);

  return render(
    <BoardPanels
      groupUid="g1"
      open={null}
      round={null}
      history={null}
      categories={[]}
      labels={[]}
      tags={[]}
      members={[{ memberUid: "m1", name: "Maja Novak", former: false, self: true }]}
      facts={FACTS}
      myMemberUid="m1"
      myRole="GROUP_ADMIN"
      request={request}
      hrefs={boardHrefs(PATH, query, overrides.open?.uid)}
      path={PATH}
      query={query}
      now={NOW}
      timeZone={ZONE}
      groupZone={ZONE}
      {...overrides}
    />,
  );
}

describe("BoardPanels", () => {
  it("draws nothing where the URL opened neither a task nor the form", () => {
    const { container } = panels({});

    expect(container).toBeEmptyDOMElement();
  });

  it("draws the task's facts for a task the URL named", () => {
    panels({ task: "t1" }, { open: TASK });

    expect(screen.getByRole("heading", { name: "Mop the floor" })).toBeInTheDocument();
  });

  it("draws the round rather than the task's facts where the URL named one", () => {
    panels({ task: "t1", round: "c9" }, { open: TASK, round: ROUND, history: HISTORY });

    expect(screen.queryByRole("heading", { name: "Mop the floor" })).not.toBeInTheDocument();
    expect(screen.getByRole("dialog")).toBeInTheDocument();
  });

  it("draws the form with no facts behind it for a task being created", () => {
    panels({ task: "new" });

    expect(screen.getByRole("dialog", { name: "New task" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Mop the floor" })).not.toBeInTheDocument();
  });

  it("opens the editor where the URL asked for it and the task is the reader's", () => {
    panels({ task: "t1", edit: "1" }, { open: TASK });

    expect(screen.getAllByRole("button", { name: "Save changes" })[0]).toBeInTheDocument();
  });

  it("refuses the editor on a task the reader may not change", () => {
    panels({ task: "t1", edit: "1" }, { open: TASK, facts: { ...FACTS, editable: false } });

    expect(screen.queryByRole("button", { name: "Save changes" })).not.toBeInTheDocument();
  });

  it("draws the rounds already recorded under the task's facts", () => {
    panels({ task: "t1" }, { open: TASK, history: HISTORY });

    expect(screen.getByRole("heading", { name: "Completion history" })).toBeInTheDocument();
  });
});

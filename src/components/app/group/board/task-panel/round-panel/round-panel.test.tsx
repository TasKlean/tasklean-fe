// @vitest-environment jsdom

import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const undoRoundAction = vi.fn<
  (groupUid: string, roundUid: string) => Promise<{ error: string | null }>
>(async () => ({ error: null }));

vi.mock("@/app/(app)/app/groups/[uid]/actions/actions", () => ({
  undoRoundAction: (groupUid: string, roundUid: string) => undoRoundAction(groupUid, roundUid),
}));

const router = { replace: vi.fn(), back: vi.fn(), push: vi.fn() };

vi.mock("next/navigation", () => ({ useRouter: () => router }));

import { RoundPanel } from "@/components/app/group/board/task-panel/round-panel/round-panel";
import type { TaskCompletion } from "@/lib/tasks/completions/completions.types";

const NOW = new Date("2026-03-10T11:00:00Z");

const ZONE = "Europe/Ljubljana";

const TASK_HREF = "/app/groups/g1?task=t1";

const ROUND: TaskCompletion = {
  uid: "c9",
  outcome: "DONE",
  dateCompleted: "2026-03-10T09:30:00",
  dueDate: "2026-03-09T22:59:00",
};

function panel(canUndo: boolean, round: TaskCompletion = ROUND) {
  return render(
    <RoundPanel
      round={round}
      label="Mop the floor"
      backHref={TASK_HREF}
      groupUid="g1"
      canUndo={canUndo}
      undoneHref={`${TASK_HREF}&undone=1`}
      now={NOW}
      timeZone={ZONE}
    />,
  );
}

beforeEach(() => {
  undoRoundAction.mockClear();
  router.replace.mockClear();
});

describe("RoundPanel", () => {
  it("offers the undo where the round is the reader's to take back", () => {
    panel(true);

    expect(screen.getByRole("button", { name: "Undo this round" })).toBeInTheDocument();
  });

  it("draws no press where the endpoint would refuse one", () => {
    panel(false);

    expect(screen.queryByRole("button", { name: "Undo this round" })).toBeNull();
  });

  it("draws no press for a round the payload did not name", () => {
    panel(true, { outcome: "DONE" });

    expect(screen.queryByRole("button", { name: "Undo this round" })).toBeNull();
  });

  it("keeps the way back to the task whether or not it can be undone", () => {
    panel(false);

    expect(screen.getByRole("link", { name: "Back" })).toHaveAttribute("href", TASK_HREF);
  });
});

// @vitest-environment jsdom

import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

const nudgeTaskAction = vi.fn(async (_groupUid: string, _taskUid: string) => ({
  error: null as string | null,
}));

vi.mock("@/app/(app)/app/groups/[uid]/actions/actions", () => ({
  nudgeTaskAction: (groupUid: string, taskUid: string) => nudgeTaskAction(groupUid, taskUid),
}));

import { NudgePress } from "@/components/app/group/board/task-panel/complete-button/nudge-press";

const onNotice = vi.fn();

function press() {
  return render(
    <NudgePress groupUid="g1" taskUid="t1" heldBy="Ana Kovac" size="lg" onNotice={onNotice} />,
  );
}

beforeEach(() => {
  onNotice.mockClear();
  nudgeTaskAction.mockClear();
  nudgeTaskAction.mockResolvedValue({ error: null });
});

describe("NudgePress", () => {
  it("says what it does at rest, there being no hover on a touch screen", () => {
    press();

    const button = screen.getByRole("button", { name: "Nudge Ana Kovac" });

    expect(button).toBeInTheDocument();
    expect(button).not.toBeDisabled();
  });

  it("nudges the task it was given", async () => {
    press();

    await userEvent.click(screen.getByRole("button"));

    await waitFor(() => expect(nudgeTaskAction).toHaveBeenCalledWith("g1", "t1"));
  });

  it("goes dead and says so once sent, the cooldown having been spent", async () => {
    press();

    await userEvent.click(screen.getByRole("button"));

    const done = await screen.findByRole("button", { name: "Nudged Ana Kovac" });

    expect(done).toBeDisabled();
    expect(onNotice).not.toHaveBeenCalled();
  });

  it("hands a refusal to the panel and stays pressable", async () => {
    nudgeTaskAction.mockResolvedValue({ error: "You can nudge again in 48 minutes." });
    press();

    await userEvent.click(screen.getByRole("button"));

    await waitFor(() =>
      expect(onNotice).toHaveBeenCalledWith({
        tone: "error",
        text: "You can nudge again in 48 minutes.",
      }),
    );
    expect(screen.getByRole("button", { name: "Nudge Ana Kovac" })).toBeInTheDocument();
  });
});

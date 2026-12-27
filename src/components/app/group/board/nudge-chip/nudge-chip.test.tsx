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

import { NudgeChip } from "@/components/app/group/board/nudge-chip/nudge-chip";

const ANA = { memberUid: "m2", name: "Ana", lastName: "Kovac" };

function chip(member: typeof ANA | undefined = ANA) {
  return render(<NudgeChip groupUid="g1" taskUid="t1" member={member} taskName="Mop the floor" />);
}

beforeEach(() => {
  nudgeTaskAction.mockClear();
  nudgeTaskAction.mockResolvedValue({ error: null });
});

describe("NudgeChip", () => {
  it("names who the press reaches and which task it is about", () => {
    chip();

    expect(
      screen.getByRole("button", { name: "Nudge Ana Kovac about Mop the floor" }),
    ).toBeInTheDocument();
  });

  it("nudges the task it was given", async () => {
    chip();

    await userEvent.click(screen.getByRole("button"));

    await waitFor(() => expect(nudgeTaskAction).toHaveBeenCalledWith("g1", "t1"));
  });

  it("goes quiet once it has been sent, the cooldown having been spent", async () => {
    chip();

    await userEvent.click(screen.getByRole("button"));

    await waitFor(() => expect(screen.queryByRole("button")).not.toBeInTheDocument());
    expect(screen.getByText("Nudged Ana Kovac.")).toBeInTheDocument();
  });

  it("stays pressable and says why when the nudge is refused", async () => {
    nudgeTaskAction.mockResolvedValue({ error: "You can nudge again in 48 minutes." });
    chip();

    await userEvent.click(screen.getByRole("button"));

    expect(await screen.findByRole("alert")).toHaveTextContent("48 minutes");
    expect(screen.getByRole("button")).toBeInTheDocument();
  });

  it("names whoever has it where the roster could not name them", () => {
    chip({ memberUid: "m2" } as typeof ANA);

    expect(screen.getByRole("button", { name: /^Nudge whoever has it/ })).toBeInTheDocument();
  });
});

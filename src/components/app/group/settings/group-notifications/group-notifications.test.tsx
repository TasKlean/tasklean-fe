// @vitest-environment jsdom

import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

vi.mock("@/app/(app)/app/groups/[uid]/settings/notifications/actions/actions", () => ({
  saveMemberSettingsAction: vi.fn(async () => ({ error: null })),
}));

import { GroupNotifications } from "@/components/app/group/settings/group-notifications/group-notifications";
import type { MemberSettings } from "@/lib/notifications/settings/member/member.types";

const SETTINGS: MemberSettings = {
  muted: ["TASK_DELETED"],
  events: [
    { event: "TASK_ASSIGNED", entity: "TASK", email: false, push: true },
    { event: "TASK_DELETED", entity: "TASK", email: false, push: false },
    { event: "MEMBER_JOINED", entity: "GROUP_MEMBER", email: true, push: true },
  ],
};

function draw(): void {
  render(<GroupNotifications settings={SETTINGS} memberUid="m1" />);
}

function sectionPress(name: string): HTMLElement {
  return screen
    .getAllByRole("button", { name: new RegExp(name) })
    .find((press) => press.hasAttribute("aria-expanded")) as HTMLElement;
}

async function openSection(name: string): Promise<void> {
  await userEvent.click(sectionPress(name));
}

function box(label: string): HTMLInputElement {
  return screen.getByRole("checkbox", { name: label });
}

function form(): HTMLFormElement {
  return document.querySelector("form") as HTMLFormElement;
}

function posted(name: string): string[] {
  return [...form().querySelectorAll(`input[name="${name}"]`)].map(
    (input) => (input as HTMLInputElement).value,
  );
}

describe("GroupNotifications", () => {
  it("carries every row it drew, since a silenced one posts nothing of its own", () => {
    draw();

    expect(posted("event")).toEqual(["TASK_ASSIGNED", "TASK_DELETED", "MEMBER_JOINED"]);
  });

  it("carries the membership, which the endpoint takes in its path", () => {
    draw();

    expect(posted("memberUid")).toEqual(["m1"]);
  });

  it("draws a silenced event as off and the rest as on", async () => {
    draw();
    await openSection("Tasks");

    expect(box("Tasks: Assigned, notify me in this group")).toBeChecked();
    expect(box("Tasks: Deleted, notify me in this group")).not.toBeChecked();
  });

  it("draws what reaches the reader as a mark rather than a control", async () => {
    draw();
    await openSection("Tasks");

    const row = screen.getByText("Assigned").closest("li") as HTMLElement;

    expect(within(row).getAllByText("Tasks: Assigned, Push: yes").length).toBeGreaterThan(0);
    expect(within(row).getAllByText("Tasks: Assigned, Email: no").length).toBeGreaterThan(0);
    expect(within(row).getAllByRole("checkbox")).toHaveLength(1);
  });

  it("says a section's events disagree rather than picking one of them", () => {
    draw();

    const row = sectionPress("Tasks").closest("div") as HTMLElement;

    expect(within(row).getAllByText("Tasks, Push: some").length).toBeGreaterThan(0);
    expect(within(row).getAllByText("Tasks, Email: no").length).toBeGreaterThan(0);
  });

  it("reads a section's pair off its own events, not off the silences", async () => {
    draw();
    await userEvent.click(box("Every notification, notify me in this group"));

    const row = sectionPress("Members").closest("div") as HTMLElement;

    expect(within(row).getAllByText("Members, Email: yes").length).toBeGreaterThan(0);
  });

  it("keeps a shut section's rows in the form, so tidying up silences nothing", () => {
    draw();

    expect(sectionPress("Tasks")).toHaveAttribute("aria-expanded", "false");
    expect(posted("event")).toContain("TASK_ASSIGNED");
  });

  it("counts the rows that still reach the reader", () => {
    draw();

    expect(screen.getAllByText("2/3")).toHaveLength(2);
  });

  it("has nothing to save until a switch moves", async () => {
    draw();
    await openSection("Tasks");

    for (const save of screen.getAllByRole("button", { name: "Save changes" })) {
      expect(save).toBeDisabled();
    }

    await userEvent.click(box("Tasks: Assigned, notify me in this group"));

    for (const save of screen.getAllByRole("button", { name: "Save changes" })) {
      expect(save).toBeEnabled();
    }
  });

  it("says a change is unsaved beside the switches", async () => {
    draw();
    await openSection("Tasks");

    await userEvent.click(box("Tasks: Assigned, notify me in this group"));

    expect(screen.getByRole("status")).toHaveTextContent(/unsaved changes/i);
  });

  it("turns every row a section stands for", async () => {
    draw();
    await openSection("Tasks");

    await userEvent.click(box("Tasks, all 2, notify me in this group"));

    expect(box("Tasks: Assigned, notify me in this group")).toBeChecked();
    expect(box("Tasks: Deleted, notify me in this group")).toBeChecked();
  });

  it("turns every row at once from the switch over them all", async () => {
    draw();
    await userEvent.click(box("Every notification, notify me in this group"));
    await openSection("Tasks");

    expect(box("Tasks: Assigned, notify me in this group")).toBeChecked();
    expect(box("Tasks: Deleted, notify me in this group")).toBeChecked();
  });

  it("leads out to where the channels themselves are set", () => {
    draw();

    expect(screen.getByRole("link", { name: "notification settings" })).toHaveAttribute(
      "href",
      "/app/settings/notifications",
    );
  });

  it("names its sections from the rows rather than from a list of its own", () => {
    draw();

    expect(sectionPress("Tasks")).toBeInTheDocument();
    expect(sectionPress("Members")).toBeInTheDocument();
  });
});

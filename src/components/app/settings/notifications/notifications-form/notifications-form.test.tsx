// @vitest-environment jsdom

import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

vi.mock("@/app/(app)/app/settings/notifications/actions/actions", () => ({
  saveNotificationSettingsAction: vi.fn(async () => ({ error: null })),
}));

import { saveNotificationSettingsAction } from "@/app/(app)/app/settings/notifications/actions/actions";
import { NotificationsForm } from "@/components/app/settings/notifications/notifications-form/notifications-form";
import type { NotificationSettings } from "@/lib/notifications/settings/settings.types";

const SETTINGS: NotificationSettings = {
  quietHours: { start: "22:00:00", end: "07:00:00" },
  events: [
    { event: "TASK_ASSIGNED", entity: "TASK", email: false, push: true },
    { event: "TASK_DELETED", entity: "TASK", email: false, push: false },
    { event: "MEMBER_JOINED", entity: "GROUP_MEMBER", email: true, push: true },
  ],
};

function box(label: string): HTMLInputElement {
  return screen.getByRole("checkbox", { name: label });
}

function sectionPress(name: string): HTMLElement {
  return screen
    .getAllByRole("button", { name: new RegExp(name) })
    .find((press) => press.hasAttribute("aria-expanded")) as HTMLElement;
}

async function openSection(name: string): Promise<void> {
  await userEvent.click(sectionPress(name));
}

function formHolding(selector: string): HTMLFormElement {
  return [...document.querySelectorAll("form")].find((form) =>
    form.querySelector(selector),
  ) as HTMLFormElement;
}

async function pressReset(): Promise<void> {
  await userEvent.click(screen.getByRole("button", { name: "Reset to defaults" }));
  await userEvent.click(screen.getByRole("button", { name: "Reset" }));
}

function sent(): FormData {
  const calls = vi.mocked(saveNotificationSettingsAction).mock.calls;
  return calls[calls.length - 1]?.[1] as FormData;
}

function posted(name: string): string[] {
  const form = formHolding('input[name="event"]');
  return [...form.querySelectorAll(`input[name="${name}"]`)].map(
    (input) => (input as HTMLInputElement).value,
  );
}

describe("NotificationsForm", () => {
  it("opens with every section shut, so the screen is its four rows", () => {
    render(<NotificationsForm settings={SETTINGS} heading={<h2 key="h">Notifications</h2>} />);

    expect(sectionPress("Tasks")).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByRole("checkbox", { name: /Tasks: Assigned/ })).toBeNull();
  });

  it("shows a section's own events once it is opened", async () => {
    render(<NotificationsForm settings={SETTINGS} heading={<h2 key="h">Notifications</h2>} />);

    await openSection("Tasks");

    expect(sectionPress("Tasks")).toHaveAttribute("aria-expanded", "true");
  });

  it("keeps a shut section's boxes in the form, so tidying it clears nothing", () => {
    render(<NotificationsForm settings={SETTINGS} heading={<h2 key="h">Notifications</h2>} />);

    expect(posted("push")).toContain("TASK_ASSIGNED");
  });

  it("carries every row it drew, including one that is off in both columns", () => {
    render(<NotificationsForm settings={SETTINGS} heading={<h2 key="h">Notifications</h2>} />);

    expect(posted("event")).toEqual(["TASK_ASSIGNED", "TASK_DELETED", "MEMBER_JOINED"]);
  });

  it("carries the quiet hours it is not editing", () => {
    render(<NotificationsForm settings={SETTINGS} heading={<h2 key="h">Notifications</h2>} />);
    const form = document.querySelector("form");

    expect(form?.querySelector<HTMLInputElement>('input[name="quietHoursStart"]')?.value).toBe(
      "22:00:00",
    );
  });

  it("announces a section switch as mixed where its events disagree", () => {
    render(<NotificationsForm settings={SETTINGS} heading={<h2 key="h">Notifications</h2>} />);

    expect(box("Tasks, all 2, push").indeterminate).toBe(true);
  });

  it("announces a section switch as on where they agree", () => {
    render(<NotificationsForm settings={SETTINGS} heading={<h2 key="h">Notifications</h2>} />);

    const members = box("Members, all 1, push");
    expect(members.indeterminate).toBe(false);
    expect(members.checked).toBe(true);
  });

  it("turns a whole section on from a mixed switch", async () => {
    render(<NotificationsForm settings={SETTINGS} heading={<h2 key="h">Notifications</h2>} />);
    await openSection("Tasks");

    await userEvent.click(box("Tasks, all 2, push"));

    expect(box("Tasks: Deleted, push").checked).toBe(true);
    expect(box("Tasks: Assigned, push").checked).toBe(true);
  });

  it("leaves the other column alone when a section is set", async () => {
    render(<NotificationsForm settings={SETTINGS} heading={<h2 key="h">Notifications</h2>} />);
    await openSection("Tasks");

    await userEvent.click(box("Tasks, all 2, push"));

    expect(box("Tasks: Assigned, email").checked).toBe(false);
  });

  it("sets every row on the screen from the top switch, across sections", async () => {
    render(<NotificationsForm settings={SETTINGS} heading={<h2 key="h">Notifications</h2>} />);
    await openSection("Tasks");
    await openSection("Members");

    await userEvent.click(box("Every notification, email"));

    expect(box("Tasks: Assigned, email").checked).toBe(true);
    expect(box("Members: Someone joined, email").checked).toBe(true);
  });

  it("has nothing to save until something is changed", async () => {
    render(<NotificationsForm settings={SETTINGS} heading={<h2 key="h">Notifications</h2>} />);
    await openSection("Tasks");

    for (const save of screen.getAllByRole("button", { name: "Save changes" })) {
      expect(save).toBeDisabled();
    }

    await userEvent.click(box("Tasks: Assigned, email"));

    for (const save of screen.getAllByRole("button", { name: "Save changes" })) {
      expect(save).toBeEnabled();
    }
  });

  it("asks before it puts everything back", async () => {
    render(<NotificationsForm settings={SETTINGS} heading={<h2 key="h">Notifications</h2>} />);

    await userEvent.click(screen.getByRole("button", { name: "Reset to defaults" }));

    expect(screen.getByText(/Put everything back/i)).toBeInTheDocument();
  });

  it("names its own intent, so the action can tell the two apart", async () => {
    render(<NotificationsForm settings={SETTINGS} heading={<h2 key="h">Notifications</h2>} />);

    await pressReset();

    await waitFor(() => expect(sent().get("intent")).toBe("reset"));
  });

  it("carries the quiet hours through a reset, which would otherwise clear them", async () => {
    render(<NotificationsForm settings={SETTINGS} heading={<h2 key="h">Notifications</h2>} />);

    await pressReset();

    await waitFor(() => expect(sent().get("quietHoursEnd")).toBe("07:00:00"));
  });

  it("keeps the reset off the grid's submits, so Enter saves rather than resets", async () => {
    render(<NotificationsForm settings={SETTINGS} heading={<h2 key="h">Notifications</h2>} />);
    await userEvent.click(screen.getByRole("button", { name: "Reset to defaults" }));

    const submits = [...formHolding('input[name="event"]').querySelectorAll("button[type=submit]")];

    expect(submits.length).toBeGreaterThan(0);
    for (const submit of submits) {
      expect(within(submit as HTMLElement).queryByText(/Save/)).not.toBeNull();
    }
  });

  it("counts what each column is on for, out of what the screen drew", () => {
    render(<NotificationsForm settings={SETTINGS} heading={<h2 key="h">Notifications</h2>} />);

    expect(screen.getAllByText("2/3")).toHaveLength(2);
    expect(screen.getAllByText("1/3")).toHaveLength(2);
  });

  it("says a change is unsaved beside the switches, not above the card", async () => {
    render(<NotificationsForm settings={SETTINGS} heading={<h2 key="h">Notifications</h2>} />);
    await openSection("Tasks");

    await userEvent.click(box("Tasks: Assigned, email"));

    expect(screen.getByRole("status")).toHaveTextContent(/unsaved changes/i);
  });

  it("puts the question away once the action answers", async () => {
    render(<NotificationsForm settings={SETTINGS} heading={<h2 key="h">Notifications</h2>} />);

    await userEvent.click(screen.getByRole("button", { name: "Reset to defaults" }));
    expect(screen.getByText(/Put everything back/i)).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "Reset" }));

    await waitFor(() => expect(screen.queryByText(/Put everything back/i)).toBeNull());
  });

  it("says what each event is for, beside its name", async () => {
    render(<NotificationsForm settings={SETTINGS} heading={<h2 key="h">Notifications</h2>} />);
    await openSection("Tasks");

    expect(screen.getByRole("button", { name: "About Tasks: Assigned" })).toBeInTheDocument();
  });
});

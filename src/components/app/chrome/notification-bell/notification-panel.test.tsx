// @vitest-environment jsdom

import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NotificationPanel } from "@/components/app/chrome/notification-bell/notification-panel";
import type { NotificationPage } from "@/lib/notifications/notifications.types";

const pageAction = vi.fn();
const readAction = vi.fn();
const readAllAction = vi.fn();

vi.mock("@/app/(app)/actions/actions", () => ({
  notificationPageAction: (...args: unknown[]) => pageAction(...args),
  markNotificationReadAction: (...args: unknown[]) => readAction(...args),
  markAllNotificationsReadAction: (...args: unknown[]) => readAllAction(...args),
  notificationSummaryAction: vi.fn(),
}));

const ASSIGNED = {
  uid: "n1",
  event: "TASK_ASSIGNED",
  context: {
    groupUid: "g1",
    taskUid: "t1",
    actorName: "Dan",
    taskName: "Bins",
    groupName: "Flat 3B",
  },
  isRead: false,
  dateCreated: "2026-12-25T09:00:00",
  aboutMe: true,
};

const GONE = {
  uid: "n2",
  event: "GROUP_DELETED",
  context: { groupUid: "g1", actorName: "Dan", groupName: "Flat 3B" },
  isRead: false,
  dateCreated: "2026-12-25T08:00:00",
};

function first(items: unknown[], nextCursor: string | null = null, unread = 1): NotificationPage {
  return { items, nextCursor, unread } as NotificationPage;
}

function draw(page: NotificationPage, onUnread = vi.fn()) {
  render(<NotificationPanel first={page} timeZone="Europe/Ljubljana" onUnread={onUnread} />);
  return onUnread;
}

beforeEach(() => {
  readAction.mockResolvedValue({ ok: true });
  readAllAction.mockResolvedValue({ ok: true });
  pageAction.mockResolvedValue({ ok: true, page: first([], null, 0) });
});

afterEach(() => vi.clearAllMocks());

describe("the rows", () => {
  it("reads the sentence out and leads to the task", () => {
    draw(first([ASSIGNED]));

    expect(screen.getByRole("link", { name: "Dan assigned you Bins in Flat 3B." })).toHaveAttribute(
      "href",
      "/app/groups/g1?task=t1",
    );
  });

  it("draws no link into a group the reader can no longer open", () => {
    draw(first([GONE]));

    expect(screen.getByText(/deleted the group/)).toBeInTheDocument();
    expect(screen.queryByRole("link")).not.toBeInTheDocument();
  });

  it("says a row is unread in words, the fill being decoration", () => {
    draw(first([ASSIGNED]));

    expect(screen.getByText("Unread.")).toBeInTheDocument();
  });

  it("says nothing of the kind once one is read", () => {
    draw(first([{ ...ASSIGNED, isRead: true }]));

    expect(screen.queryByText("Unread.")).not.toBeInTheDocument();
  });

  it("says which half of the catalog a row came from, the mark being decoration", () => {
    draw(first([ASSIGNED, { ...ASSIGNED, uid: "n9", event: "PASSWORD_CHANGED", context: {} }]));

    expect(screen.getByText("About a group.")).toBeInTheDocument();
    expect(screen.getByText("About your account.")).toBeInTheDocument();
  });

  it("says nothing of the kind for an event the catalog has grown", () => {
    draw(first([{ ...ASSIGNED, event: "TASK_FROBBED" }]));

    expect(screen.queryByText(/^About /)).not.toBeInTheDocument();
  });

  it("stands in where the list is empty", () => {
    draw(first([], null, 0));

    expect(screen.getByText("Nothing yet.")).toBeInTheDocument();
  });
});

describe("marking one read", () => {
  it("marks it where it is pressed", async () => {
    draw(first([ASSIGNED]));

    await userEvent.click(screen.getByRole("link"));

    await waitFor(() => expect(readAction).toHaveBeenCalledWith("n1"));
  });

  it("takes one off the badge rather than counting the rows it has loaded", async () => {
    const onUnread = vi.fn();
    render(
      <NotificationPanel
        first={first([ASSIGNED], "cursor-1", 50)}
        timeZone="Europe/Ljubljana"
        onUnread={onUnread}
      />,
    );

    await userEvent.click(screen.getByRole("link"));

    await waitFor(() => expect(onUnread).toHaveBeenCalled());
    const update = onUnread.mock.calls[0][0] as (held: number) => number;
    expect(update(50)).toBe(49);
  });

  it("gives it back to the badge when the write is refused", async () => {
    readAction.mockResolvedValue({ ok: false, message: "We could not reach TasKlean." });
    const onUnread = vi.fn();
    render(
      <NotificationPanel
        first={first([ASSIGNED], null, 50)}
        timeZone="Europe/Ljubljana"
        onUnread={onUnread}
      />,
    );

    await userEvent.click(screen.getByRole("link"));

    await waitFor(() => expect(onUnread).toHaveBeenCalledTimes(2));
    const back = onUnread.mock.calls[1][0] as (held: number) => number;
    expect(back(49)).toBe(50);
  });

  it("puts it back and says why when the write is refused", async () => {
    readAction.mockResolvedValue({ ok: false, message: "We could not reach TasKlean." });
    draw(first([ASSIGNED]));

    await userEvent.click(screen.getByRole("link"));

    expect(await screen.findByRole("alert")).toHaveTextContent("We could not reach TasKlean.");
    expect(screen.getByText("Unread.")).toBeInTheDocument();
  });

  it("asks nothing of the backend for a row already read", async () => {
    draw(first([{ ...ASSIGNED, isRead: true }]));

    await userEvent.click(screen.getByRole("link"));

    expect(readAction).not.toHaveBeenCalled();
  });
});

describe("marking them all read", () => {
  it("clears the badge", async () => {
    const onUnread = draw(first([ASSIGNED]));

    await userEvent.click(screen.getByRole("button", { name: "Mark all read" }));

    await waitFor(() => expect(readAllAction).toHaveBeenCalled());
    expect(onUnread).toHaveBeenCalledWith(0);
  });

  it("is dead while nothing is unread", () => {
    draw(first([{ ...ASSIGNED, isRead: true }], null, 0));

    expect(screen.getByRole("button", { name: "Mark all read" })).toBeDisabled();
  });
});

describe("the filter", () => {
  it("re-reads from the first page, the old cursor being another list's", async () => {
    draw(first([ASSIGNED], "cursor-1"));

    await userEvent.click(screen.getByRole("button", { name: "Unread" }));

    await waitFor(() =>
      expect(pageAction).toHaveBeenCalledWith({ cursor: null, unreadOnly: true }),
    );
  });

  it("asks nothing when the filter already holds", async () => {
    draw(first([ASSIGNED]));

    await userEvent.click(screen.getByRole("button", { name: "All" }));

    expect(pageAction).not.toHaveBeenCalled();
  });
});

describe("load more", () => {
  it("appends rather than replacing what is on screen", async () => {
    pageAction.mockResolvedValue({ ok: true, page: first([GONE], null, 2) });
    draw(first([ASSIGNED], "cursor-1"));

    await userEvent.click(screen.getByRole("button", { name: "Load more" }));

    expect(await screen.findByText(/deleted the group/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /assigned you Bins/ })).toBeInTheDocument();
  });

  it("carries the filter the cursor was issued under", async () => {
    draw(first([ASSIGNED], "cursor-1"));

    await userEvent.click(screen.getByRole("button", { name: "Load more" }));

    await waitFor(() =>
      expect(pageAction).toHaveBeenCalledWith({ cursor: "cursor-1", unreadOnly: false }),
    );
  });

  it("offers nothing more where the page was the last", () => {
    draw(first([ASSIGNED]));

    expect(screen.queryByRole("button", { name: "Load more" })).not.toBeInTheDocument();
  });
});

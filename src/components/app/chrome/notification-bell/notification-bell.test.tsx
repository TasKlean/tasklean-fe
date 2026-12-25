// @vitest-environment jsdom

import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NotificationBell } from "@/components/app/chrome/notification-bell/notification-bell";

const summaryAction = vi.fn();
const pageAction = vi.fn();

vi.mock("@/app/(app)/actions/actions", () => ({
  notificationSummaryAction: (...args: unknown[]) => summaryAction(...args),
  notificationPageAction: (...args: unknown[]) => pageAction(...args),
  markNotificationReadAction: vi.fn(),
  markAllNotificationsReadAction: vi.fn(),
}));

function page(items: unknown[] = [], unread = 0) {
  return { ok: true, page: { items, nextCursor: null, unread } };
}

function hide(hidden: boolean) {
  Object.defineProperty(document, "hidden", { configurable: true, value: hidden });
  document.dispatchEvent(new Event("visibilitychange"));
}

beforeEach(() => {
  summaryAction.mockResolvedValue({ unread: 0, newestAt: null });
  pageAction.mockResolvedValue(page());
});

afterEach(() => {
  vi.clearAllMocks();
  vi.useRealTimers();
});

describe("the badge", () => {
  it("says how many are unread in its own name", () => {
    render(<NotificationBell initialUnread={3} timeZone="Europe/Ljubljana" />);

    expect(screen.getByRole("button", { name: "Notifications, 3 unread" })).toBeInTheDocument();
  });

  it("says nothing of a count when there is none", () => {
    render(<NotificationBell initialUnread={0} timeZone="Europe/Ljubljana" />);

    expect(screen.getByRole("button", { name: "Notifications" })).toBeInTheDocument();
  });

  it("caps the digits so the circle cannot outgrow the bell", () => {
    render(<NotificationBell initialUnread={1240} timeZone="Europe/Ljubljana" />);

    expect(screen.getByRole("button", { name: "Notifications, 1240 unread" })).toHaveTextContent(
      "99+",
    );
  });
});

describe("the press", () => {
  it("reads the first page on the way in, and nothing before that", async () => {
    render(<NotificationBell initialUnread={1} timeZone="Europe/Ljubljana" />);
    expect(pageAction).not.toHaveBeenCalled();

    await userEvent.click(screen.getByRole("button", { name: /Notifications/ }));

    await waitFor(() => expect(pageAction).toHaveBeenCalledWith({ cursor: null }));
    expect(screen.getByRole("heading", { name: "Notifications" })).toBeInTheDocument();
  });

  it("says what it opened, so a reader is told there is a popup", async () => {
    render(<NotificationBell initialUnread={0} timeZone="Europe/Ljubljana" />);
    const bell = screen.getByRole("button", { name: "Notifications" });
    expect(bell).toHaveAttribute("aria-expanded", "false");

    await userEvent.click(bell);

    expect(bell).toHaveAttribute("aria-expanded", "true");
    expect(bell).toHaveAttribute("aria-controls", expect.any(String));
  });

  it("reads nothing on the way out, which would spend the limit for nothing", async () => {
    render(<NotificationBell initialUnread={1} timeZone="Europe/Ljubljana" />);
    const bell = screen.getByRole("button", { name: /Notifications/ });

    await userEvent.click(bell);
    await waitFor(() => expect(pageAction).toHaveBeenCalledTimes(1));
    await userEvent.click(bell);

    expect(pageAction).toHaveBeenCalledTimes(1);
  });

  it("reports a refused read instead of an empty list", async () => {
    pageAction.mockResolvedValue({ ok: false, message: "Reload the page to start again." });
    render(<NotificationBell initialUnread={1} timeZone="Europe/Ljubljana" />);

    await userEvent.click(screen.getByRole("button", { name: /Notifications/ }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Reload the page to start again.");
  });
});

describe("the poll", () => {
  it("asks again once the interval is up", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    hide(false);
    summaryAction.mockResolvedValue({ unread: 7, newestAt: null });
    render(<NotificationBell initialUnread={0} timeZone="Europe/Ljubljana" />);

    await vi.advanceTimersByTimeAsync(60_000);

    expect(
      await screen.findByRole("button", { name: "Notifications, 7 unread" }),
    ).toBeInTheDocument();
  });

  it("spends nothing while the tab is in the background", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    hide(true);
    render(<NotificationBell initialUnread={0} timeZone="Europe/Ljubljana" />);

    await vi.advanceTimersByTimeAsync(180_000);

    expect(summaryAction).not.toHaveBeenCalled();
  });

  it("catches up the moment the tab comes back", async () => {
    hide(true);
    summaryAction.mockResolvedValue({ unread: 2, newestAt: null });
    render(<NotificationBell initialUnread={0} timeZone="Europe/Ljubljana" />);

    hide(false);

    expect(
      await screen.findByRole("button", { name: "Notifications, 2 unread" }),
    ).toBeInTheDocument();
  });
});

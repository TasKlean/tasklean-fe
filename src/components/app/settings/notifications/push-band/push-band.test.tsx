// @vitest-environment jsdom

import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const savePushAction = vi.fn<() => Promise<string | null>>(async () => null);
const removePushAction = vi.fn<() => Promise<string | null>>(async () => null);
const vapidKeyAction = vi.fn(async () => "BPk-key");

vi.mock("@/app/(app)/actions/actions", () => ({
  savePushAction: (...args: unknown[]) => savePushAction(...(args as [])),
  removePushAction: () => removePushAction(),
  vapidKeyAction: () => vapidKeyAction(),
}));

import { PushBand } from "@/components/app/settings/notifications/push-band/push-band";

const SUBSCRIPTION = {
  toJSON: () => ({ endpoint: "https://push.test/x", keys: { p256dh: "k1", auth: "k2" } }),
  unsubscribe: async () => true,
};

const requestPermission = vi.fn(async () => "granted" as NotificationPermission);
const subscribe = vi.fn(async () => SUBSCRIPTION);

function browser({
  permission = "default",
  existing = null,
  push = true,
  standalone,
  registers = true,
  subscribeThrows = false,
}: {
  permission?: NotificationPermission;
  existing?: unknown;
  push?: boolean;
  standalone?: boolean;
  registers?: boolean;
  subscribeThrows?: boolean | "other";
}) {
  if (!push) {
    Reflect.deleteProperty(window, "PushManager");
    vi.stubGlobal("PushManager", undefined);
    vi.stubGlobal("navigator", standalone === undefined ? {} : { standalone });
    return;
  }

  vi.stubGlobal("PushManager", class {});
  vi.stubGlobal("Notification", { permission, requestPermission });
  vi.stubGlobal("navigator", {
    serviceWorker: {
      register: async () => {
        if (!registers) throw new Error("no worker here");
        return {};
      },
      ready: Promise.resolve({
        pushManager: {
          getSubscription: async () => existing,
          subscribe: subscribeThrows
            ? async () => {
                throw subscribeThrows === "other"
                  ? new DOMException("Not allowed", "NotAllowedError")
                  : new DOMException("Registration failed", "AbortError");
              }
            : subscribe,
        },
      }),
    },
  });
}

beforeEach(() => {
  savePushAction.mockClear();
  removePushAction.mockClear();
  requestPermission.mockClear();
  subscribe.mockClear();
  requestPermission.mockImplementation(async () => "granted");
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("PushBand", () => {
  it("offers no press where the browser has blocked it, there being nothing to press", async () => {
    browser({ permission: "denied" });
    render(<PushBand />);

    expect(await screen.findByText(/blocked for TasKlean/)).toBeInTheDocument();
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });

  it("tells an iPhone in a tab to install, rather than offering a dead press", async () => {
    browser({ push: false, standalone: false });
    render(<PushBand />);

    expect(await screen.findByText(/Home Screen/)).toBeInTheDocument();
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });

  it("asks, subscribes and stores from the one press", async () => {
    browser({ permission: "default" });
    render(<PushBand />);

    await userEvent.click(await screen.findByRole("button", { name: "Turn on" }));

    await waitFor(() => expect(savePushAction).toHaveBeenCalled());
    expect(requestPermission).toHaveBeenCalledTimes(1);
    expect(await screen.findByText(/are on for this device/)).toBeInTheDocument();
  });

  it("shows the block rather than an error when the prompt is refused", async () => {
    browser({ permission: "default" });
    requestPermission.mockImplementation(async () => "denied");
    render(<PushBand />);

    await userEvent.click(await screen.findByRole("button", { name: "Turn on" }));

    expect(await screen.findByText(/blocked for TasKlean/)).toBeInTheDocument();
    expect(savePushAction).not.toHaveBeenCalled();
  });

  it("drops the address at both ends when turned off", async () => {
    browser({ permission: "granted", existing: SUBSCRIPTION });
    render(<PushBand />);

    await userEvent.click(await screen.findByRole("button", { name: "Turn off" }));

    await waitFor(() => expect(removePushAction).toHaveBeenCalled());
    expect(await screen.findByText(/are off on this device/)).toBeInTheDocument();
  });

  it("reports a refused save rather than claiming push is on", async () => {
    browser({ permission: "default" });
    savePushAction.mockImplementation(async () => "This browser is no longer one of your devices.");
    render(<PushBand />);

    await userEvent.click(await screen.findByRole("button", { name: "Turn on" }));

    expect(await screen.findByText(/no longer one of your devices/)).toBeInTheDocument();
    expect(screen.queryByText(/are on for this device/)).not.toBeInTheDocument();

    savePushAction.mockImplementation(async () => null);
  });
});

describe("a press that cannot finish", () => {
  it("says so and asks nothing where the worker will not register", async () => {
    browser({ permission: "default", registers: false });
    render(<PushBand />);

    await userEvent.click(await screen.findByRole("button", { name: "Turn on" }));

    expect(await screen.findByText(/could not start on this device/)).toBeInTheDocument();
    expect(requestPermission).not.toHaveBeenCalled();
  });

  it("blames the key read rather than the browser when ours answered with none", async () => {
    browser({ permission: "default" });
    vapidKeyAction.mockImplementation(async () => null as unknown as string);
    render(<PushBand />);

    await userEvent.click(await screen.findByRole("button", { name: "Turn on" }));

    expect(await screen.findByText(/could not be set up right now/)).toBeInTheDocument();
    expect(subscribe).not.toHaveBeenCalled();

    vapidKeyAction.mockImplementation(async () => "BPk-key");
  });

  it("says the service was unreachable rather than telling them to reload", async () => {
    browser({ permission: "default", subscribeThrows: true });
    const logged = vi.spyOn(console, "error").mockImplementation(() => undefined);
    render(<PushBand />);

    await userEvent.click(await screen.findByRole("button", { name: "Turn on" }));

    expect(await screen.findByText(/could not reach its notification service/)).toBeInTheDocument();
    expect(screen.queryByText(/Reload the page/)).not.toBeInTheDocument();

    logged.mockRestore();
  });

  it("blames the browser when it refuses, and keeps the reason out of the line", async () => {
    browser({ permission: "default", subscribeThrows: "other" });
    const logged = vi.spyOn(console, "error").mockImplementation(() => undefined);
    render(<PushBand />);

    await userEvent.click(await screen.findByRole("button", { name: "Turn on" }));

    expect(await screen.findByText(/browser could not complete/)).toBeInTheDocument();
    expect(savePushAction).not.toHaveBeenCalled();
    expect(logged).toHaveBeenCalled();

    logged.mockRestore();
  });
});

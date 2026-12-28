// @vitest-environment jsdom

import { render, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const savePushAction = vi.fn(async () => null);

vi.mock("@/app/(app)/actions/actions", () => ({
  savePushAction: (...args: unknown[]) => savePushAction(...(args as [])),
}));

import { PushProbe } from "@/components/common/push-probe/push-probe";

const SUBSCRIPTION = {
  toJSON: () => ({ endpoint: "https://push.test/x", keys: { p256dh: "k1", auth: "k2" } }),
};

const requestPermission = vi.fn(async () => "granted" as NotificationPermission);
const register = vi.fn(async () => ({}));
const subscribe = vi.fn(async () => SUBSCRIPTION);

function browser({
  permission,
  existing,
}: {
  permission: NotificationPermission;
  existing: unknown;
}) {
  vi.stubGlobal("PushManager", class {});
  vi.stubGlobal("Notification", { permission, requestPermission });
  vi.stubGlobal("navigator", {
    serviceWorker: {
      register,
      ready: Promise.resolve({
        pushManager: { getSubscription: async () => existing ?? null, subscribe },
      }),
    },
  });
}

beforeEach(() => {
  savePushAction.mockClear();
  requestPermission.mockClear();
  register.mockClear();
  subscribe.mockClear();
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("PushProbe", () => {
  it("never asks for permission, which only a press may do", async () => {
    browser({ permission: "default", existing: null });
    render(<PushProbe />);

    await waitFor(() => expect(register).toHaveBeenCalled());

    expect(requestPermission).not.toHaveBeenCalled();
    expect(savePushAction).not.toHaveBeenCalled();
  });

  it("sends the address again on every start, without being asked to", async () => {
    browser({ permission: "granted", existing: SUBSCRIPTION });
    render(<PushProbe />);

    await waitFor(() =>
      expect(savePushAction).toHaveBeenCalledWith({
        endpoint: "https://push.test/x",
        p256dh: "k1",
        auth: "k2",
      }),
    );

    expect(subscribe).not.toHaveBeenCalled();
  });

  it("leaves a granted permission with no address alone, so turning push off stays off", async () => {
    browser({ permission: "granted", existing: null });
    render(<PushProbe />);

    await waitFor(() => expect(register).toHaveBeenCalled());

    expect(subscribe).not.toHaveBeenCalled();
    expect(savePushAction).not.toHaveBeenCalled();
  });

  it("does nothing at all where the reader has refused", async () => {
    browser({ permission: "denied", existing: null });
    render(<PushProbe />);

    await waitFor(() => expect(register).toHaveBeenCalled());

    expect(savePushAction).not.toHaveBeenCalled();
    expect(subscribe).not.toHaveBeenCalled();
  });
});

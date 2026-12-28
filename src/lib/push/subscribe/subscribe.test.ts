// @vitest-environment jsdom

import { afterEach, describe, expect, it, vi } from "vitest";
import { PUSH_MESSAGE } from "@/lib/push/message/message";
import {
  applicationServerKey,
  onPushSwallowed,
  readPushState,
} from "@/lib/push/subscribe/subscribe";

type Stub = { permission?: NotificationPermission; subscription?: unknown; push?: boolean };

function browser({ permission = "default", subscription, push = true }: Stub) {
  if (push) {
    vi.stubGlobal("PushManager", class {});
    vi.stubGlobal("Notification", { permission });
    vi.stubGlobal("navigator", {
      serviceWorker: {
        ready: Promise.resolve({
          pushManager: { getSubscription: async () => subscription ?? null },
        }),
      },
    });
  } else {
    Reflect.deleteProperty(window, "PushManager");
    vi.stubGlobal("PushManager", undefined);
    vi.stubGlobal("navigator", {});
  }
}

const SUBSCRIPTION = {
  toJSON: () => ({ endpoint: "https://push.test/x", keys: { p256dh: "k1", auth: "k2" } }),
};

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("applicationServerKey", () => {
  it("decodes a base64url key the way the browser expects it", () => {
    const key = "BPk-_AQIDBAUGBwgJCgsMDQ4PEBESExQVFhcYGRobHB0eHyA";

    expect(Array.from(applicationServerKey(key))).toEqual(
      Array.from(Buffer.from(key, "base64url")),
    );
  });

  it("handles a key needing no padding at all", () => {
    const key = "AAAA";

    expect(Array.from(applicationServerKey(key))).toEqual(
      Array.from(Buffer.from(key, "base64url")),
    );
  });
});

describe("readPushState", () => {
  it("reports a browser that cannot do push at all", async () => {
    browser({ push: false });

    await expect(readPushState()).resolves.toBe("unsupported");
  });

  it("reports a refusal we cannot ask past", async () => {
    browser({ permission: "denied" });

    await expect(readPushState()).resolves.toBe("blocked");
  });

  it("reports off where nobody has been asked yet", async () => {
    browser({ permission: "default" });

    await expect(readPushState()).resolves.toBe("off");
  });

  it("reports off where it was allowed but nothing was ever stored", async () => {
    browser({ permission: "granted" });

    await expect(readPushState()).resolves.toBe("off");
  });

  it("reports on only with both the permission and an address", async () => {
    browser({ permission: "granted", subscription: SUBSCRIPTION });

    await expect(readPushState()).resolves.toBe("on");
  });
});

describe("onPushSwallowed", () => {
  it("runs on the worker's own message and stops when asked", () => {
    const added: Record<string, EventListener> = {};
    let removed: EventListener | null = null;

    vi.stubGlobal("navigator", {
      serviceWorker: {
        addEventListener: (type: string, fn: EventListener) => {
          added[type] = fn;
        },
        removeEventListener: (_type: string, fn: EventListener) => {
          removed = fn;
        },
      },
    });

    const run = vi.fn();
    const stop = onPushSwallowed(run);

    added.message?.({ data: { type: PUSH_MESSAGE } } as unknown as Event);
    added.message?.({ data: { type: "something-else" } } as unknown as Event);

    expect(run).toHaveBeenCalledTimes(1);

    stop();

    expect(removed).toBe(added.message);
  });
});

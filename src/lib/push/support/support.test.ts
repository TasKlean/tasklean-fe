// @vitest-environment jsdom

import { afterEach, describe, expect, it, vi } from "vitest";
import { pushSupport } from "@/lib/push/support/support";

function browser({ push, standalone }: { push: boolean; standalone?: boolean }) {
  if (push) {
    vi.stubGlobal("PushManager", class {});
    vi.stubGlobal("Notification", class {});
  } else {
    vi.stubGlobal("PushManager", undefined);
    Reflect.deleteProperty(window, "PushManager");
  }

  const navigatorStub: Record<string, unknown> = push ? { serviceWorker: {} } : {};
  if (standalone !== undefined) navigatorStub.standalone = standalone;

  vi.stubGlobal("navigator", navigatorStub);
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("pushSupport", () => {
  it("says nothing is wrong where push is available", () => {
    browser({ push: true });

    expect(pushSupport()).toBeNull();
  });

  it("tells an iPhone in a tab to install rather than that it cannot", () => {
    browser({ push: false, standalone: false });

    expect(pushSupport()).toBe("needs-install");
  });

  it("calls a browser without push unsupported, not uninstalled", () => {
    browser({ push: false });

    expect(pushSupport()).toBe("unsupported");
  });

  it("does not read an installed iPhone as needing installing", () => {
    browser({ push: false, standalone: true });

    expect(pushSupport()).toBe("unsupported");
  });
});

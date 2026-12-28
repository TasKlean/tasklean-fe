import { readFileSync } from "node:fs";
import { createContext, runInContext } from "node:vm";
import { beforeEach, describe, expect, it } from "vitest";

type Listener = (event: unknown) => void;

type Window = {
  url: string;
  focused: boolean;
  visibilityState: string;
  focus: () => Promise<void>;
  navigate: (url: string) => Promise<void>;
};

const SOURCE = readFileSync("public/sw.js", "utf8");

const ORIGIN = "https://tasklean.test";

const PAYLOAD = {
  id: "n1",
  event: "TASK_ASSIGNED",
  title: "Bins",
  body: "Dan assigned Bins to you in Flat 3B",
  url: `${ORIGIN}/app/groups/g1?task=t9`,
  settingsUrl: `${ORIGIN}/app/groups/g1/settings/notifications`,
  actions: [
    { action: "open", title: "Open task" },
    { action: "settings", title: "Settings" },
  ],
};

let listeners: Map<string, Listener>;
let shown: { title: string; options?: Record<string, unknown> }[];
let posted: unknown[];
let navigated: string[];
let opened: string[];
let pending: Promise<unknown>[];

function windowAt(focused: boolean, visibilityState: string, url = `${ORIGIN}/app`): Window {
  return {
    url,
    focused,
    visibilityState,
    focus: async () => undefined,
    navigate: async (to: string) => {
      navigated.push(to);
    },
  };
}

function load(windows: Window[] | "throws") {
  listeners = new Map();
  shown = [];
  posted = [];
  navigated = [];
  opened = [];
  pending = [];

  const self = {
    addEventListener: (type: string, fn: Listener) => listeners.set(type, fn),
    location: { origin: ORIGIN },
    skipWaiting: () => undefined,
    clients: {
      matchAll: async () => {
        if (windows === "throws") throw new Error("unreadable");
        return windows.map((w) => ({ ...w, postMessage: (m: unknown) => posted.push(m) }));
      },
      claim: async () => undefined,
      openWindow: async (url: string) => {
        opened.push(url);
      },
    },
    registration: {
      showNotification: async (title: string, options?: Record<string, unknown>) => {
        shown.push({ title, options });
      },
    },
  };

  const context = createContext({ self, URL });
  runInContext(SOURCE, context);
}

async function push(data: unknown) {
  const event = {
    data,
    waitUntil: (p: Promise<unknown>) => pending.push(p),
  };
  listeners.get("push")?.(event);
  await Promise.all(pending);
}

async function click(action: string) {
  const event = {
    action,
    notification: {
      close: () => undefined,
      data: { url: PAYLOAD.url, settingsUrl: PAYLOAD.settingsUrl },
    },
    waitUntil: (p: Promise<unknown>) => pending.push(p),
  };
  listeners.get("notificationclick")?.(event);
  await Promise.all(pending);
}

const body = { json: () => PAYLOAD };

describe("the push handler", () => {
  beforeEach(() => {
    listeners = new Map();
  });

  it("shows the notification when nothing of ours is open", async () => {
    load([]);
    await push(body);

    expect(shown).toHaveLength(1);
    expect(shown[0].title).toBe("Bins");
    expect(posted).toHaveLength(0);
  });

  it("shows it when a window is focused but hidden", async () => {
    load([windowAt(true, "hidden")]);
    await push(body);

    expect(shown).toHaveLength(1);
  });

  it("shows it when a window is visible but not focused", async () => {
    load([windowAt(false, "visible")]);
    await push(body);

    expect(shown).toHaveLength(1);
  });

  it("shows it when the clients cannot be read at all", async () => {
    load("throws");
    await push(body);

    expect(shown).toHaveLength(1);
  });

  it("shows nothing and tells the page when a window is focused and visible", async () => {
    load([windowAt(true, "visible")]);
    await push(body);

    expect(shown).toHaveLength(0);
    expect(posted).toEqual([{ type: "tasklean:notification" }]);
  });

  it("shows a bare notification rather than nothing for a payload it cannot read", async () => {
    load([]);
    await push({
      json: () => {
        throw new Error("not json");
      },
    });

    expect(shown).toHaveLength(1);
    expect(shown[0].title).toBe("TasKlean");
  });

  it("shows a payload it cannot read even while a window is watching", async () => {
    load([windowAt(true, "visible")]);
    await push(undefined);

    expect(shown).toHaveLength(1);
  });
});

describe("a press on a notification", () => {
  it("opens what it was about, in a window that is already there", async () => {
    load([windowAt(false, "hidden")]);
    await click("");

    expect(navigated).toEqual([`${ORIGIN}/app/groups/g1?task=t9`]);
    expect(opened).toHaveLength(0);
  });

  it("opens a new window when there is none", async () => {
    load([]);
    await click("");

    expect(opened).toEqual([`${ORIGIN}/app/groups/g1?task=t9`]);
  });

  it("leads to the settings screen from the settings button", async () => {
    load([]);
    await click("settings");

    expect(opened).toEqual([`${ORIGIN}/app/groups/g1/settings/notifications`]);
  });

  it("keeps a press on this origin even when the sender named another", async () => {
    load([]);
    const event = {
      action: "",
      notification: {
        close: () => undefined,
        data: { url: "https://elsewhere.example/app/groups/g1?task=t9" },
      },
      waitUntil: (p: Promise<unknown>) => pending.push(p),
    };
    listeners.get("notificationclick")?.(event);
    await Promise.all(pending);

    expect(opened).toEqual([`${ORIGIN}/app/groups/g1?task=t9`]);
  });

  it("does nothing for a notification that leads nowhere", async () => {
    load([]);
    const event = {
      action: "",
      notification: { close: () => undefined, data: {} },
      waitUntil: (p: Promise<unknown>) => pending.push(p),
    };
    listeners.get("notificationclick")?.(event);
    await Promise.all(pending);

    expect(opened).toHaveLength(0);
    expect(navigated).toHaveLength(0);
  });
});

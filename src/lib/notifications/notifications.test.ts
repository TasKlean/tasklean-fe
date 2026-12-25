import { http, HttpResponse } from "msw";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { server } from "@/test/msw";

vi.mock("next/headers", () => ({
  cookies: async () => ({ get: (name: string) => ({ name, value: "dev-1" }) }),
  headers: async () => new Headers({ "user-agent": "Vitest UA" }),
}));

vi.mock("@/lib/auth/session/session", () => ({
  getSession: async () => ({ accessToken: "at-1", refreshToken: "rt-1", userUid: "u1" }),
}));

import {
  getMyNotifications,
  getMySummary,
  markAllNotificationsRead,
  markNotificationRead,
} from "@/lib/notifications/notifications";

const BASE = "http://api.test";
const LIST = `${BASE}/api/notifications`;

beforeAll(() => {
  process.env.API_BASE_URL = BASE;
  process.env.SESSION_SECRET = "0123456789abcdef0123456789abcdef";
  process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID = "test-client-id";
});

type Seen = { url?: string; method?: string };

function envelope(data: unknown) {
  return HttpResponse.json({ success: true, message: null, data });
}

function sent(seen: Seen): URLSearchParams {
  return new URL(seen.url ?? "").searchParams;
}

describe("getMyNotifications", () => {
  it("reads a page as the panel renders it", async () => {
    server.use(
      http.get(LIST, () =>
        envelope({
          items: [{ uid: "n1", event: "TASK_ASSIGNED", aboutMe: true }],
          nextCursor: "c2",
          unread: 4,
        }),
      ),
    );

    await expect(getMyNotifications()).resolves.toEqual({
      items: [{ uid: "n1", event: "TASK_ASSIGNED", aboutMe: true }],
      nextCursor: "c2",
      unread: 4,
    });
  });

  it("reads an empty answer as an empty page rather than a broken contract", async () => {
    server.use(http.get(LIST, () => envelope({})));

    await expect(getMyNotifications()).resolves.toEqual({
      items: [],
      nextCursor: null,
      unread: 0,
    });
  });

  it("asks for the backend's own page size when none is given", async () => {
    const seen: Seen = {};
    server.use(
      http.get(LIST, ({ request }) => {
        seen.url = request.url;
        return envelope({});
      }),
    );

    await getMyNotifications();

    expect(sent(seen).get("limit")).toBe("20");
  });

  it("leaves the filter off rather than sending it false", async () => {
    const seen: Seen = {};
    server.use(
      http.get(LIST, ({ request }) => {
        seen.url = request.url;
        return envelope({});
      }),
    );

    await getMyNotifications({ unreadOnly: false, cursor: "c1" });

    expect(sent(seen).has("unreadOnly")).toBe(false);
    expect(sent(seen).get("cursor")).toBe("c1");
  });

  it("sends the filter when the panel asks for unread only", async () => {
    const seen: Seen = {};
    server.use(
      http.get(LIST, ({ request }) => {
        seen.url = request.url;
        return envelope({});
      }),
    );

    await getMyNotifications({ unreadOnly: true });

    expect(sent(seen).get("unreadOnly")).toBe("true");
  });
});

describe("getMySummary", () => {
  it("reads the badge", async () => {
    server.use(
      http.get(`${LIST}/summary`, () =>
        envelope({ unread: 3, newestAt: "2026-12-25T10:00:00", settingsUrl: "http://x/y" }),
      ),
    );

    await expect(getMySummary()).resolves.toEqual({ unread: 3, newestAt: "2026-12-25T10:00:00" });
  });

  it("reads an account with none as a clear badge", async () => {
    server.use(http.get(`${LIST}/summary`, () => envelope({})));

    await expect(getMySummary()).resolves.toEqual({ unread: 0, newestAt: null });
  });
});

describe("markNotificationRead", () => {
  it("patches the notification it names", async () => {
    const seen: Seen = {};
    server.use(
      http.patch(`${LIST}/:uid/read`, ({ request }) => {
        seen.url = request.url;
        seen.method = request.method;
        return envelope({ uid: "n1", isRead: true });
      }),
    );

    await expect(markNotificationRead("n1")).resolves.toEqual({ uid: "n1", isRead: true });
    expect(seen.method).toBe("PATCH");
    expect(seen.url).toContain("/api/notifications/n1/read");
  });

  it("encodes a uid so it cannot become a path of its own", async () => {
    const seen: Seen = {};
    server.use(
      http.patch(`${LIST}/:uid/read`, ({ request }) => {
        seen.url = request.url;
        return envelope({});
      }),
    );

    await markNotificationRead("a/b");

    expect(seen.url).toContain("/api/notifications/a%2Fb/read");
  });
});

describe("markAllNotificationsRead", () => {
  it("answers with how many were marked", async () => {
    server.use(http.post(`${LIST}/read-all`, () => envelope(7)));

    await expect(markAllNotificationsRead()).resolves.toBe(7);
  });

  it("reads a missing count as none rather than undefined", async () => {
    server.use(http.post(`${LIST}/read-all`, () => envelope(null)));

    await expect(markAllNotificationsRead()).resolves.toBe(0);
  });
});

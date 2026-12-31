import { http, HttpResponse } from "msw";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { server } from "@/test/msw";

const { jar } = vi.hoisted(() => ({ jar: new Map<string, string>() }));

type Stub = { accessToken: string; refreshToken: string; userUid: string } | null;

const clearSession = vi.fn(async () => {});
const getSession = vi.fn<() => Promise<Stub>>(async () => ({
  accessToken: "at-1",
  refreshToken: "rt-1",
  userUid: "u1",
}));

vi.mock("@/lib/auth/session/session", () => ({
  clearSession: () => clearSession(),
  getSession: () => getSession(),
}));

vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (name: string) => ({ name, value: jar.get(name) ?? "dev-1" }),
    set: (name: string, value: string) => jar.set(name, value),
  }),
  headers: async () => new Headers({ "user-agent": "Vitest UA" }),
}));

import {
  logoutAction,
  notificationPageAction,
  syncSettingsAction,
} from "@/app/(app)/actions/actions";
import { ZONE_COOKIE_NAME } from "@/lib/time/zone/zone";
import { THEME_COOKIE_NAME } from "@/lib/preferences/theme-cookie/theme-cookie";

const BASE = "http://api.test";

beforeAll(() => {
  process.env.API_BASE_URL = BASE;
  process.env.SESSION_SECRET = "0123456789abcdef0123456789abcdef";
  process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID = "test-client-id";
});

beforeEach(() => {
  clearSession.mockClear();
  getSession.mockClear();
  jar.clear();
});

afterEach(() => {
  vi.restoreAllMocks();
});

function revokeHandler(counter: { calls: number }, status = 200) {
  return http.post(`${BASE}/api/auth/logout`, () => {
    counter.calls += 1;
    return HttpResponse.json({ success: status === 200, message: null, data: null }, { status });
  });
}

async function redirectedTo(): Promise<string | undefined> {
  const thrown = await logoutAction().catch((error: unknown) => error);
  return String((thrown as { digest?: string }).digest).split(";")[2];
}

describe("logoutAction", () => {
  it("revokes the session at the backend", async () => {
    const counter = { calls: 0 };
    server.use(revokeHandler(counter));

    await redirectedTo();

    expect(counter.calls).toBe(1);
  });

  it("clears the cookie and returns to the public site", async () => {
    server.use(revokeHandler({ calls: 0 }));

    expect(await redirectedTo()).toBe("/?signedOut=1");
    expect(clearSession).toHaveBeenCalled();
  });

  it("still signs the browser out when the backend refuses", async () => {
    server.use(revokeHandler({ calls: 0 }, 401));

    expect(await redirectedTo()).toBe("/?signedOut=1");
    expect(clearSession).toHaveBeenCalled();
  });

  it("does not call the backend without a session", async () => {
    getSession.mockResolvedValue(null as never);

    expect(await redirectedTo()).toBe("/?signedOut=1");
    expect(clearSession).toHaveBeenCalled();
  });
});

describe("logoutAction device binding", () => {
  it("tells the backend which device is leaving", async () => {
    getSession.mockResolvedValue({
      accessToken: "at-1",
      refreshToken: "rt-1",
      userUid: "u1",
    });
    const seen: { headers?: Headers } = {};
    server.use(
      http.post(`${BASE}/api/auth/logout`, ({ request }) => {
        seen.headers = request.headers;
        return HttpResponse.json({ success: true, message: null, data: null });
      }),
    );

    await redirectedTo();

    expect(seen.headers?.get("x-device-id")).toBe("dev-1");
  });
});

describe("syncSettingsAction", () => {
  function settings(
    counter: { calls: number },
    theme = "DARK",
    status = 200,
    zone?: { timeZone?: string; tzDeviceFixed?: boolean },
  ) {
    return http.get(`${BASE}/api/user-settings`, () => {
      counter.calls += 1;
      return status === 200
        ? HttpResponse.json({ success: true, data: { theme, locale: "EN", ...zone } })
        : HttpResponse.json({ success: false, message: "No." }, { status });
    });
  }

  function saves(seen: { body?: unknown }) {
    return http.put(`${BASE}/api/user-settings`, async ({ request }) => {
      seen.body = await request.json();
      return HttpResponse.json({ success: true, data: seen.body });
    });
  }

  it("answers with the saved theme where the cached one disagrees", async () => {
    jar.set(THEME_COOKIE_NAME, "LIGHT");
    server.use(settings({ calls: 0 }, "DARK"));

    await expect(syncSettingsAction()).resolves.toMatchObject({ theme: "DARK" });
    expect(jar.get(THEME_COOKIE_NAME)).toBe("DARK");
  });

  it("answers with nothing where the cached theme already agrees", async () => {
    jar.set(THEME_COOKIE_NAME, "DARK");
    server.use(settings({ calls: 0 }, "DARK"));

    await expect(syncSettingsAction()).resolves.toEqual({ theme: null, zone: null });
  });

  it("keeps the cached theme when the read fails", async () => {
    jar.set(THEME_COOKIE_NAME, "LIGHT");
    server.use(settings({ calls: 0 }, "DARK", 500));

    await expect(syncSettingsAction()).resolves.toEqual({ theme: null, zone: null });
    expect(jar.get(THEME_COOKIE_NAME)).toBe("LIGHT");
  });

  it("spends no read without a session", async () => {
    const counter = { calls: 0 };
    getSession.mockImplementationOnce(async () => null);
    server.use(settings(counter));

    await expect(syncSettingsAction()).resolves.toEqual({ theme: null, zone: null });
    expect(counter.calls).toBe(0);
  });

  it("stores the browser's zone for an account that has not pinned one", async () => {
    const seen: { body?: unknown } = {};
    jar.set(THEME_COOKIE_NAME, "DARK");
    server.use(
      settings({ calls: 0 }, "DARK", 200, { timeZone: "UTC", tzDeviceFixed: false }),
      saves(seen),
    );

    await syncSettingsAction("Europe/Ljubljana");

    expect(seen.body).toEqual({
      theme: "DARK",
      locale: "EN",
      timeZone: "Europe/Ljubljana",
      tzDeviceFixed: false,
    });
  });

  it("answers with the zone a reader pinned, so the page is drawn on it", async () => {
    jar.set(THEME_COOKIE_NAME, "DARK");
    jar.set(ZONE_COOKIE_NAME, "Europe/Ljubljana");
    server.use(
      settings({ calls: 0 }, "DARK", 200, { timeZone: "Pacific/Auckland", tzDeviceFixed: true }),
    );

    await expect(syncSettingsAction("Europe/Ljubljana")).resolves.toEqual({
      theme: null,
      zone: "Pacific/Auckland",
    });
    expect(jar.get(ZONE_COOKIE_NAME)).toBe("Pacific/Auckland");
  });

  it("answers with nothing where the zone cookie already agrees", async () => {
    jar.set(THEME_COOKIE_NAME, "DARK");
    jar.set(ZONE_COOKIE_NAME, "Pacific/Auckland");
    server.use(
      settings({ calls: 0 }, "DARK", 200, { timeZone: "Pacific/Auckland", tzDeviceFixed: true }),
    );

    await expect(syncSettingsAction("Europe/Ljubljana")).resolves.toEqual({
      theme: null,
      zone: null,
    });
  });

  it("falls back to this browser where nothing is pinned", async () => {
    jar.set(THEME_COOKIE_NAME, "DARK");
    jar.set(ZONE_COOKIE_NAME, "UTC");
    server.use(
      settings({ calls: 0 }, "DARK", 200, { timeZone: "Europe/Ljubljana", tzDeviceFixed: false }),
    );

    await expect(syncSettingsAction("Europe/Ljubljana")).resolves.toMatchObject({
      zone: "Europe/Ljubljana",
    });
    expect(jar.get(ZONE_COOKIE_NAME)).toBe("Europe/Ljubljana");
  });

  it("leaves a pinned zone alone", async () => {
    const seen: { body?: unknown } = {};
    jar.set(THEME_COOKIE_NAME, "DARK");
    server.use(
      settings({ calls: 0 }, "DARK", 200, { timeZone: "Pacific/Auckland", tzDeviceFixed: true }),
      saves(seen),
    );

    await syncSettingsAction("Europe/Ljubljana");

    expect(seen.body).toBeUndefined();
  });

  it("writes nothing where the stored zone already matches", async () => {
    const seen: { body?: unknown } = {};
    jar.set(THEME_COOKIE_NAME, "DARK");
    server.use(
      settings({ calls: 0 }, "DARK", 200, {
        timeZone: "Europe/Ljubljana",
        tzDeviceFixed: false,
      }),
      saves(seen),
    );

    await syncSettingsAction("Europe/Ljubljana");

    expect(seen.body).toBeUndefined();
  });

  it("writes nothing where the browser could not resolve a zone", async () => {
    const seen: { body?: unknown } = {};
    jar.set(THEME_COOKIE_NAME, "DARK");
    server.use(
      settings({ calls: 0 }, "DARK", 200, { timeZone: "UTC", tzDeviceFixed: false }),
      saves(seen),
    );

    await syncSettingsAction(undefined);

    expect(seen.body).toBeUndefined();
  });
});

describe("notificationPageAction", () => {
  it("reads the first page for the cursor a panel opens with", async () => {
    server.use(
      http.get(`${BASE}/api/notifications`, ({ request }) => {
        const asked = new URL(request.url);

        return HttpResponse.json({
          success: true,
          data: {
            items: [],
            nextCursor: null,
            unread: asked.searchParams.has("cursor") ? -1 : 3,
          },
        });
      }),
    );

    const result = await notificationPageAction({ cursor: null, unreadOnly: false });

    expect(result).toEqual({ ok: true, page: { items: [], nextCursor: null, unread: 3 } });
  });

  it("asks for the unread only when the panel is narrowed to them", async () => {
    server.use(
      http.get(`${BASE}/api/notifications`, ({ request }) => {
        const asked = new URL(request.url).searchParams.get("unreadOnly");

        return HttpResponse.json({
          success: true,
          data: { items: [], nextCursor: null, unread: asked === "true" ? 7 : 0 },
        });
      }),
    );

    const result = await notificationPageAction({ cursor: null, unreadOnly: true });

    expect(result.ok && result.page.unread).toBe(7);
  });
});

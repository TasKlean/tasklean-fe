import { http, HttpResponse } from "msw";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { server } from "@/test/msw";
import { SessionExpiredError } from "@/lib/api/server/server";

vi.mock("next/headers", () => ({
  cookies: async () => ({ get: () => undefined }),
  headers: async () => new Headers(),
}));

vi.mock("@/lib/auth/session/session", () => ({
  getSession: async () => ({
    accessToken: "at-1",
    refreshToken: "rt-1",
    userUid: "u1",
  }),
}));

import {
  getNotificationSettings,
  saveNotificationSettings,
} from "@/lib/notifications/settings/settings";

const BASE = "http://api.test";

const PATH = `${BASE}/api/notification-settings`;

beforeAll(() => {
  process.env.API_BASE_URL = BASE;
  process.env.SESSION_SECRET = "0123456789abcdef0123456789abcdef";
  process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID = "test-client-id";
});

const ANSWER = {
  quietHoursStart: "22:00:00",
  quietHoursEnd: "07:00:00",
  emailCadence: "IMMEDIATE",
  pushCadence: "IMMEDIATE",
  channels: {},
  entities: [
    { entity: "TASK", email: null, push: null },
    { entity: "GROUP_MEMBER", email: false, push: null },
  ],
  events: [
    { event: "TASK_ASSIGNED", entity: "TASK", email: false, push: true },
    { event: "MEMBER_JOINED", entity: "GROUP_MEMBER", email: true, push: false },
  ],
};

function answers(body: unknown) {
  server.use(http.get(PATH, () => HttpResponse.json({ success: true, data: body })));
}

describe("getNotificationSettings", () => {
  it("reads every resolved row with the section it belongs to", async () => {
    answers(ANSWER);

    const settings = await getNotificationSettings();

    expect(settings.events).toEqual([
      { event: "TASK_ASSIGNED", entity: "TASK", email: false, push: true },
      { event: "MEMBER_JOINED", entity: "GROUP_MEMBER", email: true, push: false },
    ]);
  });

  it("drops the seconds, which the picker would otherwise find no row for", async () => {
    answers(ANSWER);

    expect((await getNotificationSettings()).quietHours).toEqual({
      start: "22:00",
      end: "07:00",
    });
  });

  it("takes a quiet hour that arrives without seconds, nothing pinning which", async () => {
    answers({ ...ANSWER, quietHoursStart: "22:00", quietHoursEnd: "07:00" });

    expect((await getNotificationSettings()).quietHours).toEqual({
      start: "22:00",
      end: "07:00",
    });
  });

  it("reads a quiet hour it cannot make sense of as none", async () => {
    answers({ ...ANSWER, quietHoursStart: "late", quietHoursEnd: "07:00:00" });

    expect((await getNotificationSettings()).quietHours.start).toBeNull();
  });

  it("reads absent quiet hours as neither, rather than undefined", async () => {
    answers({ ...ANSWER, quietHoursStart: null, quietHoursEnd: null });

    expect((await getNotificationSettings()).quietHours).toEqual({ start: null, end: null });
  });

  it("drops a row naming no event or no section", async () => {
    answers({
      ...ANSWER,
      events: [
        { event: "TASK_ASSIGNED", entity: "TASK", email: false, push: true },
        { entity: "TASK", email: true, push: true },
        { event: "TASK_DELETED", email: true, push: true },
      ],
    });

    expect((await getNotificationSettings()).events).toHaveLength(1);
  });

  it("reads a missing flag as off rather than on", async () => {
    answers({ ...ANSWER, events: [{ event: "TASK_ASSIGNED", entity: "TASK" }] });

    expect((await getNotificationSettings()).events[0]).toEqual({
      event: "TASK_ASSIGNED",
      entity: "TASK",
      email: false,
      push: false,
    });
  });

  it("answers with an empty screen when the response carries nothing", async () => {
    answers({});

    expect(await getNotificationSettings()).toEqual({
      events: [],
      quietHours: { start: null, end: null },
    });
  });

  it("throws SessionExpiredError on a 401", async () => {
    server.use(
      http.get(PATH, () =>
        HttpResponse.json({ success: false, message: "Unauthorized" }, { status: 401 }),
      ),
    );

    await expect(getNotificationSettings()).rejects.toBeInstanceOf(SessionExpiredError);
  });
});

describe("saveNotificationSettings", () => {
  it("PUTs the body it is given, untouched", async () => {
    let seen: unknown = null;
    server.use(
      http.put(PATH, async ({ request }) => {
        seen = await request.json();
        return HttpResponse.json({ success: true, data: ANSWER });
      }),
    );

    const body = {
      events: [{ event: "TASK_ASSIGNED", email: true, push: false }],
      quietHoursStart: "22:00:00",
      quietHoursEnd: "07:00:00",
    };
    await saveNotificationSettings(body);

    expect(seen).toEqual(body);
  });

  it("answers with what the backend resolved, not with what was sent", async () => {
    server.use(http.put(PATH, () => HttpResponse.json({ success: true, data: ANSWER })));

    const saved = await saveNotificationSettings({
      events: [{ event: "TASK_ASSIGNED", email: true, push: true }],
      quietHoursStart: null,
      quietHoursEnd: null,
    });

    expect(saved.events[0]).toEqual({
      event: "TASK_ASSIGNED",
      entity: "TASK",
      email: false,
      push: true,
    });
  });

  it("sends an empty list as itself, which is how a reset is stored", async () => {
    let seen: { events?: unknown } = {};
    server.use(
      http.put(PATH, async ({ request }) => {
        seen = (await request.json()) as { events?: unknown };
        return HttpResponse.json({ success: true, data: ANSWER });
      }),
    );

    await saveNotificationSettings({ events: [], quietHoursStart: null, quietHoursEnd: null });

    expect(seen.events).toEqual([]);
  });
});

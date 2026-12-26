import { http, HttpResponse } from "msw";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { server } from "@/test/msw";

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
  type NotificationSettingsState,
  saveNotificationSettingsAction,
} from "@/app/(app)/app/settings/notifications/actions/actions";

const BASE = "http://api.test";

const PATH = `${BASE}/api/notification-settings`;

const EMPTY: NotificationSettingsState = { error: null };

type Body = {
  events: { event: string; email: boolean; push: boolean }[];
  quietHoursStart: string | null;
  quietHoursEnd: string | null;
};

const ANSWER = {
  quietHoursStart: null,
  quietHoursEnd: null,
  channels: {},
  entities: [{ entity: "TASK", email: null, push: null }],
  events: [{ event: "TASK_ASSIGNED", entity: "TASK", email: true, push: false }],
};

const sent: Body[] = [];

beforeAll(() => {
  process.env.API_BASE_URL = BASE;
  process.env.SESSION_SECRET = "0123456789abcdef0123456789abcdef";
  process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID = "test-client-id";
});

beforeEach(() => {
  sent.length = 0;
  server.use(
    http.put(PATH, async ({ request }) => {
      sent.push((await request.json()) as Body);
      return HttpResponse.json({ success: true, data: ANSWER });
    }),
  );
});

function form(fields: Record<string, string | string[]>): FormData {
  const data = new FormData();
  for (const [name, value] of Object.entries(fields)) {
    for (const one of Array.isArray(value) ? value : [value]) data.append(name, one);
  }
  return data;
}

const ROWS = ["TASK_ASSIGNED", "TASK_DELETED"];

describe("saveNotificationSettingsAction", () => {
  it("sends every row the form drew, ticked or not", async () => {
    await saveNotificationSettingsAction(
      EMPTY,
      form({ event: ROWS, email: ["TASK_ASSIGNED"], push: ROWS }),
    );

    expect(sent[0].events).toEqual([
      { event: "TASK_ASSIGNED", email: true, push: true },
      { event: "TASK_DELETED", email: false, push: true },
    ]);
  });

  it("keeps a row ticked in neither column, which submits nothing of its own", async () => {
    await saveNotificationSettingsAction(EMPTY, form({ event: ROWS }));

    expect(sent[0].events).toEqual([
      { event: "TASK_ASSIGNED", email: false, push: false },
      { event: "TASK_DELETED", email: false, push: false },
    ]);
  });

  it("sends the quiet hours back, which a save that omits them would clear", async () => {
    await saveNotificationSettingsAction(
      EMPTY,
      form({ event: ROWS, quietHoursStart: "22:00:00", quietHoursEnd: "07:00:00" }),
    );

    expect(sent[0]).toMatchObject({
      quietHoursStart: "22:00:00",
      quietHoursEnd: "07:00:00",
    });
  });

  it("sends no rows at all for a reset, which stores nothing", async () => {
    await saveNotificationSettingsAction(EMPTY, form({ event: ROWS, push: ROWS, intent: "reset" }));

    expect(sent[0].events).toEqual([]);
  });

  it("says which press landed, so the page can word it", async () => {
    const saved = await saveNotificationSettingsAction(EMPTY, form({ event: ROWS }));
    const reset = await saveNotificationSettingsAction(
      EMPTY,
      form({ event: ROWS, intent: "reset" }),
    );

    expect([saved.done, reset.done]).toEqual(["saved", "reset"]);
  });

  it("answers with what the backend resolved, not with what was asked for", async () => {
    const state = await saveNotificationSettingsAction(EMPTY, form({ event: ROWS, push: ROWS }));

    expect(state.settings?.events).toEqual([
      { event: "TASK_ASSIGNED", entity: "TASK", email: true, push: false },
    ]);
  });

  it("reports a refusal without saving anything", async () => {
    server.use(
      http.put(PATH, () => HttpResponse.json({ success: false, message: "Nope" }, { status: 400 })),
    );

    const state = await saveNotificationSettingsAction(EMPTY, form({ event: ROWS }));

    expect(state.error).toBe("Nope");
    expect(state.settings).toBeUndefined();
  });

  it("refuses a name that is not one of the backend's constants", async () => {
    const state = await saveNotificationSettingsAction(EMPTY, form({ event: ["drop table"] }));

    expect(state.error).not.toBeNull();
    expect(sent).toHaveLength(0);
  });
});

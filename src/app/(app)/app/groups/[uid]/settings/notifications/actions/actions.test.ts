import { http, HttpResponse } from "msw";
import { beforeAll, describe, expect, it, vi } from "vitest";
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
  type MemberSettingsState,
  saveMemberSettingsAction,
} from "@/app/(app)/app/groups/[uid]/settings/notifications/actions/actions";

const BASE = "http://api.test";

const PATH = `${BASE}/api/group-members/m1/settings`;

const EMPTY: MemberSettingsState = { error: null };

const ANSWER = {
  mutedEvents: ["TASK_DELETED"],
  events: [
    { event: "TASK_ASSIGNED", entity: "TASK", email: true, push: true },
    { event: "TASK_DELETED", entity: "TASK", email: false, push: false },
  ],
};

beforeAll(() => {
  process.env.API_BASE_URL = BASE;
  process.env.SESSION_SECRET = "0123456789abcdef0123456789abcdef";
  process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID = "test-client-id";
});

function form(fields: { event: string[]; notify: string[]; memberUid?: string }): FormData {
  const data = new FormData();
  data.set("memberUid", fields.memberUid ?? "m1");
  for (const event of fields.event) data.append("event", event);
  for (const event of fields.notify) data.append("notify", event);
  return data;
}

function accepts(): Promise<{ mutedEvents: string[] }> {
  return new Promise((resolve) => {
    server.use(
      http.put(PATH, async ({ request }) => {
        resolve((await request.json()) as { mutedEvents: string[] });
        return HttpResponse.json({ success: true, data: ANSWER });
      }),
    );
  });
}

describe("saveMemberSettingsAction", () => {
  it("silences the rows the form drew but did not keep", async () => {
    const body = accepts();

    await saveMemberSettingsAction(
      EMPTY,
      form({ event: ["TASK_ASSIGNED", "TASK_DELETED"], notify: ["TASK_ASSIGNED"] }),
    );

    expect((await body).mutedEvents).toEqual(["TASK_DELETED"]);
  });

  it("silences nothing where every row was kept", async () => {
    const body = accepts();

    await saveMemberSettingsAction(
      EMPTY,
      form({ event: ["TASK_ASSIGNED"], notify: ["TASK_ASSIGNED"] }),
    );

    expect((await body).mutedEvents).toEqual([]);
  });

  it("silences every row where none was kept, which a form of off switches posts", async () => {
    const body = accepts();

    await saveMemberSettingsAction(
      EMPTY,
      form({ event: ["TASK_ASSIGNED", "TASK_DELETED"], notify: [] }),
    );

    expect((await body).mutedEvents).toEqual(["TASK_ASSIGNED", "TASK_DELETED"]);
  });

  it("answers with how the save resolved, not with what was asked for", async () => {
    server.use(http.put(PATH, () => HttpResponse.json({ success: true, data: ANSWER })));

    const state = await saveMemberSettingsAction(
      EMPTY,
      form({ event: ["TASK_ASSIGNED", "TASK_DELETED"], notify: ["TASK_ASSIGNED"] }),
    );

    expect(state.saved).toBe(true);
    expect(state.settings?.muted).toEqual(["TASK_DELETED"]);
  });

  it("says the membership has ended when the endpoint answers 404", async () => {
    server.use(
      http.put(PATH, () =>
        HttpResponse.json({ success: false, message: "Not found" }, { status: 404 }),
      ),
    );

    const state = await saveMemberSettingsAction(
      EMPTY,
      form({ event: ["TASK_ASSIGNED"], notify: [] }),
    );

    expect(state.error).toMatch(/no longer a member/i);
  });

  it("falls back to the generic line for a refusal it has no words for", async () => {
    server.use(
      http.put(PATH, () =>
        HttpResponse.json(
          { success: false, message: "Account notices cannot be muted" },
          { status: 400 },
        ),
      ),
    );

    const state = await saveMemberSettingsAction(
      EMPTY,
      form({ event: ["TASK_ASSIGNED"], notify: [] }),
    );

    expect(state.error).toMatch(/cannot be muted/i);
  });

  it("refuses a form with no membership rather than calling nothing", async () => {
    const state = await saveMemberSettingsAction(
      EMPTY,
      form({ event: ["TASK_ASSIGNED"], notify: [], memberUid: "" }),
    );

    expect(state.error).toBeTruthy();
    expect(state.settings).toBeUndefined();
  });
});

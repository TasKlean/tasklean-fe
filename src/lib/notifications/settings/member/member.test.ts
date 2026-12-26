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

import { getMemberSettings, saveMemberSettings } from "@/lib/notifications/settings/member/member";

const BASE = "http://api.test";

const PATH = `${BASE}/api/group-members/m1/settings`;

beforeAll(() => {
  process.env.API_BASE_URL = BASE;
  process.env.SESSION_SECRET = "0123456789abcdef0123456789abcdef";
  process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID = "test-client-id";
});

const ANSWER = {
  mutedEvents: ["TASK_DELETED"],
  events: [
    { event: "TASK_ASSIGNED", entity: "TASK", email: false, push: true },
    { event: "TASK_DELETED", entity: "TASK", email: false, push: false },
  ],
};

function answers(body: unknown): void {
  server.use(http.get(PATH, () => HttpResponse.json({ success: true, data: body })));
}

describe("getMemberSettings", () => {
  it("reads the rows and the silences", async () => {
    answers(ANSWER);

    const settings = await getMemberSettings("m1");

    expect(settings.muted).toEqual(["TASK_DELETED"]);
    expect(settings.events).toHaveLength(2);
  });

  it("reads an absent flag as off rather than as missing", async () => {
    answers({ events: [{ event: "TASK_ASSIGNED", entity: "TASK" }] });

    expect(await getMemberSettings("m1")).toEqual({
      muted: [],
      events: [{ event: "TASK_ASSIGNED", entity: "TASK", email: false, push: false }],
    });
  });

  it("drops a row the backend named nothing for", async () => {
    answers({ events: [{ entity: "TASK", push: true }, ...ANSWER.events] });

    expect((await getMemberSettings("m1")).events).toHaveLength(2);
  });

  it("answers with an empty screen when the response carries nothing", async () => {
    answers(undefined);

    expect(await getMemberSettings("m1")).toEqual({ muted: [], events: [] });
  });

  it("escapes the membership it is given, which becomes a path segment", async () => {
    let seen = "";
    server.use(
      http.get(`${BASE}/api/group-members/:uid/settings`, ({ request }) => {
        seen = new URL(request.url).pathname;
        return HttpResponse.json({ success: true, data: ANSWER });
      }),
    );

    await getMemberSettings("a/b");

    expect(seen).toBe("/api/group-members/a%2Fb/settings");
  });

  it("throws SessionExpiredError on a 401", async () => {
    server.use(
      http.get(PATH, () =>
        HttpResponse.json({ success: false, message: "Unauthorized" }, { status: 401 }),
      ),
    );

    await expect(getMemberSettings("m1")).rejects.toBeInstanceOf(SessionExpiredError);
  });
});

describe("saveMemberSettings", () => {
  it("PUTs the complete list, since an absent event is unsilenced", async () => {
    let seen: unknown = null;
    server.use(
      http.put(PATH, async ({ request }) => {
        seen = await request.json();
        return HttpResponse.json({ success: true, data: ANSWER });
      }),
    );

    await saveMemberSettings("m1", { mutedEvents: ["TASK_DELETED", "ROUND_MISSED"] });

    expect(seen).toEqual({ mutedEvents: ["TASK_DELETED", "ROUND_MISSED"] });
  });

  it("answers with how the save now resolves, so the screen can redraw", async () => {
    server.use(http.put(PATH, () => HttpResponse.json({ success: true, data: ANSWER })));

    expect((await saveMemberSettings("m1", { mutedEvents: [] })).muted).toEqual(["TASK_DELETED"]);
  });
});

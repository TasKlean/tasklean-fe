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

import { getTaskStats } from "@/lib/stats/stats";

const BASE = "http://api.test";

beforeAll(() => {
  process.env.API_BASE_URL = BASE;
  process.env.SESSION_SECRET = "0123456789abcdef0123456789abcdef";
  process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID = "test-client-id";
});

function answer(data: unknown) {
  return http.get(`${BASE}/api/groups/g1/task-stats`, () =>
    HttpResponse.json({ success: true, message: "ok", data }),
  );
}

describe("getTaskStats", () => {
  it("sends the window as the two parameters the endpoint takes", async () => {
    let seen = "";

    server.use(
      http.get(`${BASE}/api/groups/g1/task-stats`, ({ request }) => {
        seen = new URL(request.url).search;

        return HttpResponse.json({ success: true, message: "ok", data: {} });
      }),
    );

    await getTaskStats("g1", {
      dateFrom: "2026-11-29T23:00:00Z",
      dateTo: "2026-12-06T23:00:00Z",
    });

    expect(seen).toBe("?dateFrom=2026-11-29T23%3A00%3A00Z&dateTo=2026-12-06T23%3A00%3A00Z");
  });

  it("sends no window at all where none was given", async () => {
    let seen = "never read";

    server.use(
      http.get(`${BASE}/api/groups/g1/task-stats`, ({ request }) => {
        seen = new URL(request.url).search;

        return HttpResponse.json({ success: true, message: "ok", data: {} });
      }),
    );

    await getTaskStats("g1");

    expect(seen).toBe("");
  });

  it("encodes a uid that came from the URL", async () => {
    server.use(
      http.get(`${BASE}/api/groups/a%3Fb/task-stats`, () =>
        HttpResponse.json({ success: true, message: "ok", data: { totalRounds: 4 } }),
      ),
    );

    await expect(getTaskStats("a?b")).resolves.toMatchObject({ totalRounds: 4 });
  });

  it("reads the rows and the totals", async () => {
    server.use(
      answer({
        totalMinutes: 440,
        totalRounds: 23,
        members: [
          { member: { memberUid: "m1", name: "Ana" }, minutes: 185, roundsDone: 9, former: false },
          { member: { memberUid: "m2", name: "Tim" }, minutes: 45, roundsDone: 2, former: true },
        ],
      }),
    );

    const stats = await getTaskStats("g1");

    expect(stats.totalMinutes).toBe(440);
    expect(stats.totalRounds).toBe(23);
    expect(stats.members).toHaveLength(2);
    expect(stats.members[1]).toMatchObject({ minutes: 45, roundsDone: 2, former: true });
  });

  it("reads an absent field as nothing done rather than as a broken contract", async () => {
    server.use(answer({ members: [{ member: { memberUid: "m1" } }] }));

    const stats = await getTaskStats("g1");

    expect(stats).toMatchObject({ totalMinutes: 0, totalRounds: 0 });
    expect(stats.members[0]).toMatchObject({ minutes: 0, roundsDone: 0, former: false });
  });

  it("reads a body with no rows as nobody having done anything", async () => {
    server.use(answer({}));

    await expect(getTaskStats("g1")).resolves.toMatchObject({ members: [] });
  });

  it("lets the backend's refusal through", async () => {
    server.use(
      http.get(`${BASE}/api/groups/g1/task-stats`, () =>
        HttpResponse.json(
          { success: false, message: "dateTo must come after dateFrom", data: null },
          { status: 400 },
        ),
      ),
    );

    await expect(getTaskStats("g1")).rejects.toThrow("dateTo must come after dateFrom");
  });
});

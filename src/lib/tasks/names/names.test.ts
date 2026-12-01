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

import { getTaskNames } from "@/lib/tasks/names/names";

const BASE = "http://api.test";

beforeAll(() => {
  process.env.API_BASE_URL = BASE;
  process.env.SESSION_SECRET = "0123456789abcdef0123456789abcdef";
  process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID = "test-client-id";
});

type Seen = { url?: string };

function namesOf(seen: Seen, rows: unknown[]) {
  return http.get(`${BASE}/api/groups/g1/task-names`, ({ request }) => {
    seen.url = request.url;
    return HttpResponse.json({ success: true, message: null, data: rows });
  });
}

describe("getTaskNames", () => {
  it("answers deleted tasks as well, which the board never does", async () => {
    const seen: Seen = {};
    server.use(
      namesOf(seen, [
        { uid: "t1", name: "Dishes", isActive: true },
        { uid: "t2", name: "Dishwasher filter", isActive: false },
      ]),
    );

    const names = await getTaskNames("g1");

    expect(names.map((task) => task.isActive)).toEqual([true, false]);
  });

  it("sends no q at all where nothing was typed, an empty one being a bound null", async () => {
    const seen: Seen = {};
    server.use(namesOf(seen, []));

    await getTaskNames("g1", "   ");

    expect(new URL(seen.url ?? "").search).toBe("");
  });

  it("sends what was typed, trimmed", async () => {
    const seen: Seen = {};
    server.use(namesOf(seen, []));

    await getTaskNames("g1", " dish ");

    expect(new URL(seen.url ?? "").searchParams.get("q")).toBe("dish");
  });

  it("answers an empty list for a body that is not an array", async () => {
    server.use(
      http.get(`${BASE}/api/groups/g1/task-names`, () =>
        HttpResponse.json({ success: true, message: null, data: null }),
      ),
    );

    expect(await getTaskNames("g1")).toEqual([]);
  });
});

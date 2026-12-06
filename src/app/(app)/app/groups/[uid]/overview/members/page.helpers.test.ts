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

vi.mock("next/navigation", () => ({
  redirect: (to: string) => {
    throw new Error(`REDIRECT:${to}`);
  },
}));

import { loadRoster } from "@/app/(app)/app/groups/[uid]/overview/members/page.helpers";

const BASE = "http://api.test";

const ROSTER = `${BASE}/api/groups/g1/members`;

beforeAll(() => {
  process.env.API_BASE_URL = BASE;
  process.env.SESSION_SECRET = "0123456789abcdef0123456789abcdef";
  process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID = "test-client-id";
});

function envelope(data: unknown) {
  return HttpResponse.json({ success: true, message: null, data });
}

function refuse(status: number, message: string) {
  return HttpResponse.json({ success: false, message, data: null }, { status });
}

describe("loadRoster", () => {
  it("reads the roster", async () => {
    server.use(http.get(ROSTER, () => envelope([{ uid: "m1", role: "ADMIN" }])));

    await expect(loadRoster("g1")).resolves.toEqual({
      members: [{ uid: "m1", role: "ADMIN" }],
      failure: null,
    });
  });

  it("reports an ordinary failure rather than taking the screen", async () => {
    server.use(http.get(ROSTER, () => refuse(500, "The roster is down")));

    await expect(loadRoster("g1")).resolves.toEqual({
      members: [],
      failure: "The roster is down",
    });
  });

  it("bounces a group that is not the reader's", async () => {
    server.use(http.get(ROSTER, () => refuse(403, "Forbidden")));

    await expect(loadRoster("g1")).rejects.toThrow(/REDIRECT:/);
  });
});

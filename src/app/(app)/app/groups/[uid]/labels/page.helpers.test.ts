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

import { loadLabels } from "@/app/(app)/app/groups/[uid]/labels/page.helpers";

const BASE = "http://api.test";

const CATEGORIES = `${BASE}/api/groups/g1/categories`;

const TAGS = `${BASE}/api/groups/g1/tags`;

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

describe("loadLabels", () => {
  it("reads both lists", async () => {
    server.use(
      http.get(CATEGORIES, () => envelope([{ uid: "c1", name: "Kitchen" }])),
      http.get(TAGS, () => envelope([{ uid: "g-1", name: "Weekly" }])),
    );

    const view = await loadLabels("g1");

    expect(view.categories).toEqual({ items: [{ uid: "c1", name: "Kitchen" }], failure: null });
    expect(view.tags.items).toHaveLength(1);
  });

  it("costs one section rather than the screen", async () => {
    server.use(
      http.get(CATEGORIES, () => refuse(500, "Categories are down")),
      http.get(TAGS, () => envelope([{ uid: "g-1", name: "Weekly" }])),
    );

    const view = await loadLabels("g1");

    expect(view.categories).toEqual({ items: [], failure: "Categories are down" });
    expect(view.tags.failure).toBeNull();
    expect(view.tags.items).toHaveLength(1);
  });

  it("bounces a group that is not the reader's", async () => {
    server.use(
      http.get(CATEGORIES, () => refuse(403, "Forbidden")),
      http.get(TAGS, () => envelope([])),
    );

    await expect(loadLabels("g1")).rejects.toThrow(/REDIRECT:/);
  });
});

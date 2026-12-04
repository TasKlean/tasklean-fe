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

import { loadShare } from "@/app/(app)/app/groups/[uid]/stats/page.helpers";
import type { StatsFilter } from "@/lib/stats/window/window.types";

const BASE = "http://api.test";

const NOW = new Date("2026-12-04T09:00:00Z");

const ZONE = "Europe/Ljubljana";

const STATS = "http://api.test/api/groups/g1/task-stats";

beforeAll(() => {
  process.env.API_BASE_URL = BASE;
  process.env.SESSION_SECRET = "0123456789abcdef0123456789abcdef";
  process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID = "test-client-id";
});

function filter(fields: Partial<StatsFilter> = {}): StatsFilter {
  return { range: "week", from: "", to: "", by: "minutes", ...fields };
}

function rows(totalRounds: number) {
  return { totalMinutes: totalRounds * 10, totalRounds, members: [] };
}

describe("loadShare", () => {
  it("reads the window and the one before it, each over its own days", async () => {
    const asked: (string | null)[] = [];
    server.use(
      http.get(STATS, ({ request }) => {
        const from = new URL(request.url).searchParams.get("dateFrom");
        asked.push(from);
        return HttpResponse.json({
          success: true,
          message: null,
          data: rows(asked.length === 1 ? 9 : 4),
        });
      }),
    );

    const view = await loadShare("g1", filter(), NOW, ZONE);

    expect(asked).toHaveLength(2);
    expect(asked[0]).not.toBe(asked[1]);
    expect(view.stats.totalRounds).toBe(9);
    expect(view.previous?.totalRounds).toBe(4);
    expect(view.failure).toBeNull();
  });

  it("names the days the window came to, so the page does not work them out twice", async () => {
    server.use(
      http.get(STATS, () => HttpResponse.json({ success: true, message: null, data: rows(1) })),
    );

    const view = await loadShare("g1", filter(), NOW, ZONE);

    expect(view.shown).toEqual({ from: "2026-11-30", to: "2026-12-06" });
  });

  it("asks once for a window with nothing before it", async () => {
    let calls = 0;
    server.use(
      http.get(STATS, () => {
        calls += 1;
        return HttpResponse.json({ success: true, message: null, data: rows(2) });
      }),
    );

    const view = await loadShare("g1", filter({ range: "all" }), NOW, ZONE);

    expect(calls).toBe(1);
    expect(view.previous).toBeNull();
  });

  it("gives the trend up on its own rather than failing the page", async () => {
    let calls = 0;
    server.use(
      http.get(STATS, () => {
        calls += 1;
        if (calls === 1) {
          return HttpResponse.json({ success: true, message: null, data: rows(7) });
        }

        return HttpResponse.json(
          { success: false, message: "Last week is down", data: null },
          { status: 500 },
        );
      }),
    );

    const view = await loadShare("g1", filter(), NOW, ZONE);

    expect(view.stats.totalRounds).toBe(7);
    expect(view.previous).toBeNull();
    expect(view.failure).toBeNull();
  });

  it("reports the share's own failure with nothing in its place", async () => {
    server.use(
      http.get(STATS, () =>
        HttpResponse.json(
          { success: false, message: "No stats today", data: null },
          { status: 500 },
        ),
      ),
    );

    const view = await loadShare("g1", filter(), NOW, ZONE);

    expect(view.failure).toBe("No stats today");
    expect(view.stats).toEqual({ totalMinutes: 0, totalRounds: 0, members: [] });
    expect(view.shown.from).toBe("2026-11-30");
  });

  it("bounces a group that is not the reader's", async () => {
    server.use(
      http.get(STATS, () =>
        HttpResponse.json({ success: false, message: "Forbidden", data: null }, { status: 403 }),
      ),
    );

    await expect(loadShare("g1", filter(), NOW, ZONE)).rejects.toThrow(/REDIRECT:/);
  });
});

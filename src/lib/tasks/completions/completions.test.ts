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

import {
  completeTask,
  getCompletion,
  getTaskHistory,
  ROUND_PAGE_SIZE,
  skipRound,
  undoRound,
} from "@/lib/tasks/completions/completions";

const BASE = "http://api.test";

beforeAll(() => {
  process.env.API_BASE_URL = BASE;
  process.env.SESSION_SECRET = "0123456789abcdef0123456789abcdef";
  process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID = "test-client-id";
});

describe("completeTask", () => {
  it("posts nothing at all for the one-press round", async () => {
    let sent: unknown = "never read";

    server.use(
      http.post(`${BASE}/api/tasks/t1/complete`, async ({ request }) => {
        sent = await request.json();

        return HttpResponse.json({ success: true, message: "ok", data: { uid: "c7" } });
      }),
    );

    const recorded = await completeTask("t1");

    expect(sent).toEqual({});
    expect(recorded.uid).toBe("c7");
  });
});

describe("skipRound", () => {
  it("posts the reason to the task's own skip path", async () => {
    let sent: unknown = "never read";

    server.use(
      http.post(`${BASE}/api/tasks/t1/skip`, async ({ request }) => {
        sent = await request.json();

        return HttpResponse.json({
          success: true,
          message: "ok",
          data: { id: 8, outcome: "SKIPPED" },
        });
      }),
    );

    const recorded = await skipRound("t1", { note: "Nobody was home" });

    expect(sent).toEqual({ note: "Nobody was home" });
    expect(recorded.outcome).toBe("SKIPPED");
  });

  it("posts nothing at all for a skip with no reason", async () => {
    let sent: unknown = "never read";

    server.use(
      http.post(`${BASE}/api/tasks/t1/skip`, async ({ request }) => {
        sent = await request.json();

        return HttpResponse.json({ success: true, message: "ok", data: { id: 9 } });
      }),
    );

    await skipRound("t1");

    expect(sent).toEqual({});
  });
});

describe("getTaskHistory", () => {
  it("asks for one page of rounds and narrows the envelope to it", async () => {
    const seen: { url?: URL } = {};

    server.use(
      http.get(`${BASE}/api/tasks/t1/completions`, ({ request }) => {
        seen.url = new URL(request.url);

        return HttpResponse.json({
          success: true,
          message: "ok",
          data: { items: [{ id: 3 }], nextCursor: "c2", total: 12 },
        });
      }),
    );

    const page = await getTaskHistory("t1", "c1");

    expect(seen.url?.searchParams.get("cursor")).toBe("c1");
    expect(seen.url?.searchParams.get("limit")).toBe(String(ROUND_PAGE_SIZE));
    expect(page).toEqual({ rounds: [{ id: 3 }], nextCursor: "c2", total: 12 });
  });

  it("reads a page carrying nothing as an empty history, not a failure", async () => {
    server.use(
      http.get(`${BASE}/api/tasks/t1/completions`, () =>
        HttpResponse.json({ success: true, message: "ok", data: {} }),
      ),
    );

    expect(await getTaskHistory("t1")).toEqual({ rounds: [], nextCursor: null, total: 0 });
  });

  it("sends no cursor for the first page", async () => {
    const seen: { url?: URL } = {};

    server.use(
      http.get(`${BASE}/api/tasks/t1/completions`, ({ request }) => {
        seen.url = new URL(request.url);

        return HttpResponse.json({ success: true, message: "ok", data: { items: [] } });
      }),
    );

    await getTaskHistory("t1");

    expect(seen.url?.searchParams.has("cursor")).toBe(false);
  });
});

describe("getCompletion", () => {
  it("reads one round by its own uid", async () => {
    server.use(
      http.get(`${BASE}/api/task-completions/c7`, () =>
        HttpResponse.json({ success: true, message: "ok", data: { uid: "c7", outcome: "DONE" } }),
      ),
    );

    expect((await getCompletion("c7")).outcome).toBe("DONE");
  });

  it("encodes the uid rather than trusting its shape", async () => {
    const seen: { url?: string } = {};

    server.use(
      http.get(`${BASE}/api/task-completions/:uid`, ({ request }) => {
        seen.url = request.url;

        return HttpResponse.json({ success: true, message: "ok", data: {} });
      }),
    );

    await getCompletion("a?b");

    expect(seen.url).toContain("/api/task-completions/a%3Fb");
  });
});

describe("undoRound", () => {
  it("deletes the round by its own uid", async () => {
    const seen: { method?: string } = {};

    server.use(
      http.delete(`${BASE}/api/task-completions/c7`, ({ request }) => {
        seen.method = request.method;

        return HttpResponse.json({ success: true, message: "ok", data: { uid: "c7" } });
      }),
    );

    await undoRound("c7");

    expect(seen.method).toBe("DELETE");
  });

  it("lets the backend's refusal through", async () => {
    server.use(
      http.delete(`${BASE}/api/task-completions/c7`, () =>
        HttpResponse.json(
          { success: false, message: "Only the most recent entry can be undone", data: null },
          { status: 409 },
        ),
      ),
    );

    await expect(undoRound("c7")).rejects.toThrow("Only the most recent entry");
  });
});

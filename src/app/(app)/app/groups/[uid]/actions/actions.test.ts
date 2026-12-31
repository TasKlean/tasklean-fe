import { http, HttpResponse } from "msw";
import { revalidatePath } from "next/cache";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { server } from "@/test/msw";

const { jar } = vi.hoisted(() => ({
  jar: [] as { name: string; value: string }[],
}));

vi.mock("@/lib/auth/session/session", () => ({
  getSession: async () => ({ accessToken: "at-1", refreshToken: "rt-1", userUid: "u1" }),
}));

vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (name: string) => ({ name, value: name === "tasklean_tz" ? "Europe/Ljubljana" : "dev-1" }),
    set: (name: string, value: string) => jar.push({ name, value }),
  }),
  headers: async () => new Headers({ "user-agent": "Vitest UA" }),
}));

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

import {
  archiveTaskAction,
  claimTaskAction,
  completeTaskAction,
  createTaskAction,
  createTaskTagAction,
  deleteTaskAction,
  loadRoundPageAction,
  setBoardViewAction,
  skipRoundAction,
  undoRoundAction,
  updateTaskAction,
} from "@/app/(app)/app/groups/[uid]/actions/actions";

const BASE = "http://api.test";

const BOARD = "/app/groups/g1";

const PRESS = { error: null };

const FORM = { error: null, savedUid: null };

const ROUND = { error: null, done: null };

beforeAll(() => {
  process.env.API_BASE_URL = BASE;
  process.env.SESSION_SECRET = "0123456789abcdef0123456789abcdef";
  process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID = "test-client-id";
});

beforeEach(() => {
  jar.length = 0;
  vi.mocked(revalidatePath).mockClear();
});

function form(fields: Record<string, string>): FormData {
  const data = new FormData();
  for (const [name, value] of Object.entries(fields)) data.set(name, value);
  return data;
}

function task(fields: Record<string, string> = {}): FormData {
  return form({ groupUid: "g1", name: "Bins", ...fields });
}

describe("setBoardViewAction", () => {
  it("remembers the layout the pressed pill carried", async () => {
    await setBoardViewAction(form({ view: "cards" }));

    expect(jar).toEqual([{ name: "tasklean_view", value: "cards" }]);
  });

  it("narrows anything else to the default, the cookie being the browser's", async () => {
    await setBoardViewAction(form({ view: "lanes" }));

    expect(jar).toEqual([{ name: "tasklean_view", value: "list" }]);
  });

  it("redraws every board, the layout following the reader to the next group", async () => {
    await setBoardViewAction(form({ view: "list" }));

    expect(revalidatePath).toHaveBeenCalledWith("/app/groups", "layout");
  });
});

describe("createTaskAction", () => {
  it("sends the task and hands back the uid the panel opens", async () => {
    let sent: unknown = null;
    server.use(
      http.post(`${BASE}/api/tasks`, async ({ request }) => {
        sent = await request.json();
        return HttpResponse.json({ success: true, message: null, data: { uid: "t9" } });
      }),
    );

    const state = await createTaskAction(FORM, task({ priority: "HIGH" }));

    expect(sent).toMatchObject({ groupUid: "g1", name: "Bins", priority: "HIGH" });
    expect(state).toEqual({ error: null, savedUid: "t9" });
    expect(revalidatePath).toHaveBeenCalledWith(BOARD);
  });

  it("sends nothing for a task with no name, and echoes what was typed", async () => {
    const state = await createTaskAction(FORM, form({ groupUid: "g1", description: "Out back" }));

    expect(state.fieldErrors?.name).toBeTruthy();
    expect(state.values?.description).toBe("Out back");
  });

  it("lands a refused assignee on its own field rather than on the task", async () => {
    server.use(
      http.post(`${BASE}/api/tasks`, () =>
        HttpResponse.json(
          { success: false, message: "Assigned member not found", data: null },
          { status: 404 },
        ),
      ),
    );

    const state = await createTaskAction(FORM, task({ assignedToUid: "m404" }));

    expect(state.fieldErrors?.assignedToUid).toBe("That member is not in this group any more.");
    expect(state.error).toBeNull();
  });
});

describe("updateTaskAction", () => {
  it("saves the task as it will then be and returns to reading it", async () => {
    let sent: unknown = null;
    server.use(
      http.put(`${BASE}/api/tasks/t1`, async ({ request }) => {
        sent = await request.json();
        return HttpResponse.json({ success: true, message: null, data: { uid: "t1" } });
      }),
    );

    const state = await updateTaskAction(FORM, task({ taskUid: "t1", name: "Recycling" }));

    expect(sent).toMatchObject({ name: "Recycling" });
    expect(state).toEqual({ error: null, savedUid: "t1" });
  });

  it("says the task is gone when the save finds nothing to save", async () => {
    server.use(
      http.put(`${BASE}/api/tasks/t1`, () =>
        HttpResponse.json(
          { success: false, message: "Task not found", data: null },
          { status: 404 },
        ),
      ),
    );

    const state = await updateTaskAction(FORM, task({ taskUid: "t1" }));

    expect(state.error).toBe("That task has been removed. Refresh to see what is left.");
    expect(state.savedUid).toBeNull();
  });
});

describe("deleteTaskAction", () => {
  it("deletes the task and redraws the board", async () => {
    server.use(
      http.delete(`${BASE}/api/tasks/t1`, () =>
        HttpResponse.json({ success: true, message: null, data: null }),
      ),
    );

    expect(await deleteTaskAction("g1", "t1")).toEqual({ error: null });
    expect(revalidatePath).toHaveBeenCalledWith(BOARD);
  });

  it("reports a task that is somebody else's to change", async () => {
    server.use(
      http.delete(`${BASE}/api/tasks/t1`, () =>
        HttpResponse.json({ success: false, message: "Forbidden", data: null }, { status: 403 }),
      ),
    );

    expect((await deleteTaskAction("g1", "t1")).error).toBeTruthy();
    expect(revalidatePath).not.toHaveBeenCalled();
  });
});

describe("completeTaskAction", () => {
  it("records the round and says where the task goes next", async () => {
    let sent: unknown = null;
    server.use(
      http.post(`${BASE}/api/tasks/t1/complete`, async ({ request }) => {
        sent = await request.json();
        return HttpResponse.json({
          success: true,
          message: null,
          data: { uid: "c1", outcome: "DONE", taskDueDate: "2030-01-15", taskDueTime: "10:00" },
        });
      }),
      // The line is dated on the household's clock, which the action reads.
      http.get(`${BASE}/api/groups/g1`, () =>
        HttpResponse.json({
          success: true,
          message: null,
          data: { uid: "g1", name: "Flat 3B", timeZone: "Europe/Ljubljana" },
        }),
      ),
    );

    const state = await completeTaskAction(
      ROUND,
      form({ groupUid: "g1", taskUid: "t1", minutes: "20", note: "Took a while" }),
    );

    expect(sent).toMatchObject({ minutes: 20, note: "Took a while" });
    expect(state.done).toMatch(/comes round again on/);
    expect(state.error).toBeNull();
  });

  it("phrases a round the backend would not take", async () => {
    server.use(
      http.post(`${BASE}/api/tasks/t1/complete`, () =>
        HttpResponse.json(
          {
            success: false,
            message: "Photo proof required",
            code: "TASK_PHOTO_PROOF_REQUIRED",
            data: null,
          },
          { status: 409 },
        ),
      ),
    );

    const state = await completeTaskAction(ROUND, form({ groupUid: "g1", taskUid: "t1" }));

    expect(state.error).toMatch(/photo/i);
    expect(state.done).toBeNull();
  });
});

describe("skipRoundAction", () => {
  it("posts the reason and nothing else", async () => {
    let sent: unknown = null;
    server.use(
      http.post(`${BASE}/api/tasks/t1/skip`, async ({ request }) => {
        sent = await request.json();
        return HttpResponse.json({
          success: true,
          message: null,
          data: { uid: "c2", outcome: "SKIPPED", taskStatus: "COMPLETED" },
        });
      }),
    );

    const state = await skipRoundAction(
      ROUND,
      form({ groupUid: "g1", taskUid: "t1", note: "Nobody was in" }),
    );

    expect(sent).toEqual({ note: "Nobody was in" });
    expect(state.done).toBe("Skipped. This task is finished.");
  });
});

describe("archiveTaskAction", () => {
  it("retires the task and redraws the board", async () => {
    server.use(
      http.post(`${BASE}/api/tasks/t1/archive`, () =>
        HttpResponse.json({ success: true, message: null, data: { uid: "t1" } }),
      ),
    );

    expect(await archiveTaskAction("g1", "t1")).toEqual(PRESS);
    expect(revalidatePath).toHaveBeenCalledWith(BOARD);
  });
});

describe("claimTaskAction", () => {
  it("takes the task", async () => {
    server.use(
      http.post(`${BASE}/api/tasks/t1/claim`, () =>
        HttpResponse.json({ success: true, message: null, data: { uid: "t1" } }),
      ),
    );

    expect(await claimTaskAction("g1", "t1")).toEqual(PRESS);
  });

  it("says somebody else got there first", async () => {
    server.use(
      http.post(`${BASE}/api/tasks/t1/claim`, () =>
        HttpResponse.json(
          {
            success: false,
            message: "Already assigned",
            code: "TASK_ALREADY_ASSIGNED",
            data: null,
          },
          { status: 409 },
        ),
      ),
    );

    expect((await claimTaskAction("g1", "t1")).error).toMatch(/taken this task already/);
  });
});

describe("undoRoundAction", () => {
  it("takes the round back and redraws the board it puts the task on", async () => {
    server.use(
      http.delete(`${BASE}/api/task-completions/c1`, () =>
        HttpResponse.json({ success: true, message: null, data: { uid: "c1" } }),
      ),
    );

    expect(await undoRoundAction("g1", "c1")).toEqual(PRESS);
    expect(revalidatePath).toHaveBeenCalledWith(BOARD);
  });

  it("refuses anything but the newest round in the backend's own words", async () => {
    server.use(
      http.delete(`${BASE}/api/task-completions/c1`, () =>
        HttpResponse.json(
          {
            success: false,
            message: "Not the latest",
            code: "TASK_COMPLETION_NOT_LATEST",
            data: null,
          },
          { status: 409 },
        ),
      ),
    );

    expect((await undoRoundAction("g1", "c1")).error).toMatch(/newest round/);
  });
});

describe("loadRoundPageAction", () => {
  it("asks for the page after the cursor it was handed", async () => {
    let asked: string | null = null;
    server.use(
      http.get(`${BASE}/api/tasks/t1/completions`, ({ request }) => {
        asked = new URL(request.url).searchParams.get("cursor");
        return HttpResponse.json({
          success: true,
          message: null,
          data: { items: [], nextCursor: null, total: 0 },
        });
      }),
    );

    const result = await loadRoundPageAction("t1", { cursor: "c5" });

    expect(asked).toBe("c5");
    expect(result.ok).toBe(true);
  });

  it("reports a cursor it will not send rather than starting again", async () => {
    const result = await loadRoundPageAction("t1", { cursor: "x".repeat(600) });

    expect(result).toEqual({ ok: false, message: expect.any(String) });
  });

  it("says to reload when the backend will not take the cursor", async () => {
    server.use(
      http.get(`${BASE}/api/tasks/t1/completions`, () =>
        HttpResponse.json(
          {
            success: false,
            message: "The page cursor is not valid",
            code: "PAGE_CURSOR_INVALID",
            data: null,
          },
          { status: 400 },
        ),
      ),
    );

    const result = await loadRoundPageAction("t1", { cursor: "v1-shaped" });

    expect(result).toEqual({
      ok: false,
      message: "We could not load more rounds. Reload the page to start again.",
    });
  });
});

describe("createTaskTagAction", () => {
  it("hands back the name the household stored, not the one typed", async () => {
    server.use(
      http.post(`${BASE}/api/tags`, () =>
        HttpResponse.json({ success: true, message: null, data: { uid: "g-1", name: "Weekly" } }),
      ),
    );

    expect(await createTaskTagAction("g1", "weekly", "#2563EB")).toEqual({
      name: "Weekly",
      error: null,
    });
  });

  it("treats a name the household already holds as the tag to attach", async () => {
    server.use(
      http.post(`${BASE}/api/tags`, () =>
        HttpResponse.json(
          { success: false, message: "Tag already exists", data: null },
          { status: 409 },
        ),
      ),
    );

    expect(await createTaskTagAction("g1", "Weekly", "#2563EB")).toEqual({
      name: "Weekly",
      error: null,
    });
  });
});

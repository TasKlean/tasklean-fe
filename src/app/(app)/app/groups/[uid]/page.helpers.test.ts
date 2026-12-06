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

import {
  categoryChoices,
  loadBoard,
  openTaskFacts,
} from "@/app/(app)/app/groups/[uid]/page.helpers";
import type { LoadedGroup } from "@/app/(app)/app/groups/[uid]/group.helpers";
import type { RoundPage } from "@/lib/tasks/completions/completions.types";
import { taskQuery } from "@/lib/tasks/filter/filter";
import type { Task } from "@/lib/tasks/tasks/tasks.types";

const BASE = "http://api.test";

const QUERY = taskQuery({});

beforeAll(() => {
  process.env.API_BASE_URL = BASE;
  process.env.SESSION_SECRET = "0123456789abcdef0123456789abcdef";
  process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID = "test-client-id";
});

function envelope(data: unknown) {
  return HttpResponse.json({ success: true, message: null, data });
}

function board(data: unknown = { items: [], totalTasks: 0 }) {
  return http.get(`${BASE}/api/groups/g1/tasks`, () => envelope(data));
}

function roster(...members: unknown[]) {
  return http.get(`${BASE}/api/groups/g1/members`, () => envelope(members));
}

function labels() {
  return [
    http.get(`${BASE}/api/groups/g1/categories`, () => envelope([])),
    http.get(`${BASE}/api/groups/g1/tags`, () => envelope([])),
  ];
}

function member(uid: string, name: string, fields: Record<string, unknown> = {}) {
  return { uid, user: { name, lastName: "Novak" }, ...fields };
}

function groupRead(myMemberUid = "m1"): Promise<LoadedGroup> {
  return Promise.resolve({ group: { uid: "g1", myMemberUid }, failure: null });
}

function refuse(status: number, message: string) {
  return HttpResponse.json({ success: false, message, data: null }, { status });
}

describe("loadBoard", () => {
  it("reads the rows, the roster and both label lists together", async () => {
    server.use(
      board({ items: [{ uid: "t1" }], totalTasks: 1 }),
      roster(member("m1", "Dan")),
      http.get(`${BASE}/api/groups/g1/categories`, () =>
        envelope([{ uid: "c1", name: "Kitchen" }]),
      ),
      http.get(`${BASE}/api/groups/g1/tags`, () =>
        envelope([{ uid: "g-1", name: "Weekly", color: "#2563eb" }]),
      ),
    );

    const view = await loadBoard("g1", QUERY, groupRead(), "", null);

    expect(view.failure).toBeNull();
    expect(view.board.totalTasks).toBe(1);
    expect(view.categories).toHaveLength(1);
    expect(view.tags).toEqual([{ uid: "g-1", name: "Weekly", color: "#2563eb" }]);
  });

  it("reports the board's own failure, which is the only one that costs the screen", async () => {
    server.use(
      http.get(`${BASE}/api/groups/g1/tasks`, () => refuse(500, "The board is down")),
      roster(member("m1", "Dan")),
      ...labels(),
    );

    const view = await loadBoard("g1", QUERY, groupRead(), "", null);

    expect(view.failure).toBe("The board is down");
    expect(view.members).toHaveLength(1);
  });

  it("costs a filter menu rather than the board when a label read fails", async () => {
    server.use(
      board({ items: [], totalTasks: 0 }),
      roster(member("m1", "Dan")),
      http.get(`${BASE}/api/groups/g1/categories`, () => refuse(500, "No categories")),
      http.get(`${BASE}/api/groups/g1/tags`, () => refuse(500, "No tags")),
    );

    const view = await loadBoard("g1", QUERY, groupRead(), "", null);

    expect(view.failure).toBeNull();
    expect(view.categories).toEqual([]);
    expect(view.tags).toEqual([]);
  });

  it("marks the reader's own row and the people who have left", async () => {
    server.use(
      board(),
      roster(member("m1", "Dan"), member("m2", "Ana", { isActive: false })),
      ...labels(),
    );

    const view = await loadBoard("g1", QUERY, groupRead(), "", null);

    expect(view.members).toEqual([
      { memberUid: "m1", name: "Dan Novak", former: false, self: true },
      { memberUid: "m2", name: "Ana Novak", former: true, self: false },
    ]);
  });

  it("leaves out a member nothing can name", async () => {
    server.use(board(), roster(member("m1", "Dan"), { uid: "m2", user: {} }), ...labels());

    const view = await loadBoard("g1", QUERY, groupRead(), "", null);

    expect(view.members).toHaveLength(1);
  });

  it("reads the open task and its first page of rounds by uid", async () => {
    server.use(
      board(),
      roster(),
      ...labels(),
      http.get(`${BASE}/api/tasks/t1`, () => envelope({ uid: "t1", name: "Bins" })),
      http.get(`${BASE}/api/tasks/t1/completions`, () =>
        envelope({ items: [{ uid: "c1" }], nextCursor: null, total: 1 }),
      ),
    );

    const view = await loadBoard("g1", QUERY, groupRead(), "t1", null);

    expect(view.open?.name).toBe("Bins");
    expect(view.history?.total).toBe(1);
  });

  it("asks for nothing when the URL names no task", async () => {
    server.use(board(), roster(), ...labels());

    const view = await loadBoard("g1", QUERY, groupRead(), "", null);

    expect(view.open).toBeNull();
    expect(view.history).toBeNull();
    expect(view.round).toBeNull();
  });

  it("opens the board rather than an error for a task that is gone", async () => {
    server.use(
      board(),
      roster(),
      ...labels(),
      http.get(`${BASE}/api/tasks/t1`, () => refuse(404, "Task not found")),
      http.get(`${BASE}/api/tasks/t1/completions`, () => refuse(404, "Task not found")),
    );

    const view = await loadBoard("g1", QUERY, groupRead(), "t1", null);

    expect(view.open).toBeNull();
    expect(view.failure).toBeNull();
  });

  it("reads the round the URL names, whatever page it sits on", async () => {
    server.use(
      board(),
      roster(),
      ...labels(),
      http.get(`${BASE}/api/task-completions/c9`, () => envelope({ uid: "c9", outcome: "DONE" })),
    );

    const view = await loadBoard("g1", QUERY, groupRead(), "", "c9");

    expect(view.round?.uid).toBe("c9");
  });

  it("bounces a group that is not the reader's, which a 403 is", async () => {
    server.use(
      http.get(`${BASE}/api/groups/g1/tasks`, () => refuse(403, "Forbidden")),
      roster(),
      ...labels(),
    );

    await expect(loadBoard("g1", QUERY, groupRead(), "", null)).rejects.toThrow(/REDIRECT:/);
  });

  it("asks for the board before the group has landed", async () => {
    let asked: string | null = null;

    server.use(
      http.get(`${BASE}/api/groups/g1/tasks`, ({ request }) => {
        asked = new URL(request.url).search;
        return envelope({ items: [], totalTasks: 0 });
      }),
      roster(member("m1", "Dan")),
      ...labels(),
    );

    const pending = new Promise<LoadedGroup>((resolve) => {
      const tick = setInterval(() => {
        if (asked === null) return;
        clearInterval(tick);
        resolve({ group: { uid: "g1", myMemberUid: "m1" }, failure: null });
      }, 1);
    });

    const view = await loadBoard("g1", QUERY, pending, "", null);

    expect(asked).toBe("");
    expect(view.members).toEqual([
      { memberUid: "m1", name: "Dan Novak", former: false, self: true },
    ]);
  });

  it("waits for the group only to resolve who=me into a membership", async () => {
    let asked: string | null = null;

    server.use(
      http.get(`${BASE}/api/groups/g1/tasks`, ({ request }) => {
        asked = new URL(request.url).searchParams.get("assignedToUid");
        return envelope({ items: [], totalTasks: 0 });
      }),
      roster(),
      ...labels(),
    );

    await loadBoard("g1", taskQuery({ who: "me" }), groupRead("m7"), "", null);

    expect(asked).toBe("m7");
  });
});

const NOW = new Date("2026-12-04T09:00:00Z");

const ZONE = "Europe/Ljubljana";

function openTask(fields: Partial<Task> = {}): Task {
  return { uid: "t1", name: "Bins", status: "TODO", createdBy: { memberUid: "m1" }, ...fields };
}

function rounds(...items: RoundPage["rounds"]): RoundPage {
  return { rounds: items, nextCursor: null, total: items.length };
}

describe("openTaskFacts", () => {
  it("says nothing is on where no task is open", () => {
    expect(openTaskFacts(null, null, "m1", "GROUP_MEMBER", NOW, ZONE)).toEqual({
      editable: false,
      heldBy: null,
      doneFor: null,
      skippable: false,
      newestUid: null,
      undoable: false,
    });
  });

  it("names whoever holds the task, an admin included", () => {
    const task = openTask({ assignedTo: { memberUid: "m2", name: "Ana", lastName: "Novak" } });

    const facts = openTaskFacts(task, null, "m1", "GROUP_ADMIN", NOW, ZONE);

    expect(facts.heldBy).toBe("Ana Novak");
    expect(facts.skippable).toBe(false);
  });

  it("still blocks the press for a holder the roster could not name", () => {
    const task = openTask({ assignedTo: { memberUid: "m2" } });

    expect(openTaskFacts(task, null, "m1", "GROUP_MEMBER", NOW, ZONE).heldBy).toBe("somebody else");
  });

  it("holds the next round back where one is already recorded ahead", () => {
    const task = openTask({ recurrenceType: "WEEKLY", nextDueDate: "2026-12-20T10:00:00" });
    const page = rounds({ uid: "c1", dueDate: "2026-12-20T10:00:00" });

    const facts = openTaskFacts(task, page, "m1", "GROUP_ADMIN", NOW, ZONE);

    expect(facts.doneFor).toBeTruthy();
    expect(facts.skippable).toBe(false);
  });

  it("offers the newest round back to whoever is attributed with it", () => {
    const task = openTask();
    const page = rounds({ uid: "c9", attributedTo: { memberUid: "m1" } }, { uid: "c8" });

    const facts = openTaskFacts(task, page, "m1", "GROUP_MEMBER", NOW, ZONE);

    expect(facts.newestUid).toBe("c9");
    expect(facts.undoable).toBe(true);
  });

  it("offers nothing back to a member who did not record it", () => {
    const task = openTask();
    const page = rounds({ uid: "c9", attributedTo: { memberUid: "m2" } });

    expect(openTaskFacts(task, page, "m1", "GROUP_MEMBER", NOW, ZONE).undoable).toBe(false);
  });

  it("takes nothing back on an archived task, whose history is frozen", () => {
    const task = openTask({ status: "ARCHIVED" });
    const page = rounds({ uid: "c9", attributedTo: { memberUid: "m1" } });

    expect(openTaskFacts(task, page, "m1", "GROUP_ADMIN", NOW, ZONE).undoable).toBe(false);
  });
});

describe("categoryChoices", () => {
  it("keeps the colour and the icon a filter pill wears", () => {
    const rows = categoryChoices([
      { uid: "c1", name: "Kitchen", color: "#2563eb", icon: "utensils" },
      { uid: "c2", name: "Garden" },
    ]);

    expect(rows).toEqual([
      { uid: "c1", name: "Kitchen", color: "#2563eb", icon: "utensils" },
      { uid: "c2", name: "Garden", color: undefined, icon: undefined },
    ]);
  });

  it("leaves out a category nothing can name", () => {
    expect(categoryChoices([{ uid: "c1" }, { name: "Garden" }])).toEqual([]);
  });
});

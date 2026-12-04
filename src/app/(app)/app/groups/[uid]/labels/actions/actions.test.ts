import { http, HttpResponse } from "msw";
import { revalidatePath } from "next/cache";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { server } from "@/test/msw";

vi.mock("@/lib/auth/session/session", () => ({
  getSession: async () => ({ accessToken: "at-1", refreshToken: "rt-1", userUid: "u1" }),
}));

vi.mock("next/headers", () => ({
  cookies: async () => ({ get: (name: string) => ({ name, value: "dev-1" }) }),
  headers: async () => new Headers({ "user-agent": "Vitest UA" }),
}));

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

import {
  createCategoryAction,
  createTagAction,
  deleteCategoryAction,
  deleteTagAction,
  updateCategoryAction,
  updateTagAction,
} from "@/app/(app)/app/groups/[uid]/labels/actions/actions";

const BASE = "http://api.test";

const GROUP = "/app/groups/g1";

const TYPED = "#2563EB";

const BLUE = "#2563eb";

const FORM = { error: null, saved: false };

const PRESS = { error: null };

const TAKEN = { success: false, message: "Name already exists", data: null };

beforeAll(() => {
  process.env.API_BASE_URL = BASE;
  process.env.SESSION_SECRET = "0123456789abcdef0123456789abcdef";
  process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID = "test-client-id";
});

beforeEach(() => {
  vi.mocked(revalidatePath).mockClear();
});

function form(fields: Record<string, string>): FormData {
  const data = new FormData();
  for (const [name, value] of Object.entries(fields)) data.set(name, value);
  return data;
}

describe("createCategoryAction", () => {
  it("sends the group in the body, a label write naming it nowhere else", async () => {
    let sent: unknown = null;
    server.use(
      http.post(`${BASE}/api/categories`, async ({ request }) => {
        sent = await request.json();
        return HttpResponse.json({ success: true, message: null, data: { uid: "c1" } });
      }),
    );

    const state = await createCategoryAction(
      FORM,
      form({ groupUid: "g1", name: "Kitchen", color: TYPED, icon: "utensils" }),
    );

    expect(sent).toEqual({ groupUid: "g1", name: "Kitchen", color: BLUE, icon: "utensils" });
    expect(state).toEqual({ error: null, saved: true });
  });

  it("redraws the whole group, a category being drawn on the board as well", async () => {
    server.use(
      http.post(`${BASE}/api/categories`, () =>
        HttpResponse.json({ success: true, message: null, data: { uid: "c1" } }),
      ),
    );

    await createCategoryAction(FORM, form({ groupUid: "g1", name: "Kitchen", color: TYPED }));

    expect(revalidatePath).toHaveBeenCalledWith(GROUP, "layout");
  });

  it("puts a taken name on the field rather than above the form", async () => {
    server.use(
      http.post(`${BASE}/api/categories`, () => HttpResponse.json(TAKEN, { status: 409 })),
    );

    const state = await createCategoryAction(
      FORM,
      form({ groupUid: "g1", name: "Kitchen", color: TYPED }),
    );

    expect(state.fieldErrors?.name).toBeTruthy();
    expect(state.error).toBeNull();
    expect(state.values?.name).toBe("Kitchen");
  });

  it("sends nothing for a name nobody typed", async () => {
    const state = await createCategoryAction(FORM, form({ groupUid: "g1", color: TYPED }));

    expect(state.fieldErrors?.name).toBeTruthy();
    expect(state.saved).toBe(false);
  });
});

describe("updateCategoryAction", () => {
  it("replaces the label, so the colour and icon it already wears ride along", async () => {
    let sent: unknown = null;
    server.use(
      http.put(`${BASE}/api/categories/c1`, async ({ request }) => {
        sent = await request.json();
        return HttpResponse.json({ success: true, message: null, data: { uid: "c1" } });
      }),
    );

    const state = await updateCategoryAction(
      FORM,
      form({ groupUid: "g1", uid: "c1", name: "Kitchen", color: TYPED, icon: "utensils" }),
    );

    expect(sent).toEqual({ name: "Kitchen", color: BLUE, icon: "utensils" });
    expect(state).toEqual({ error: null, saved: true });
  });

  it("reports a rename onto a name that is taken, deleted or not", async () => {
    server.use(
      http.put(`${BASE}/api/categories/c1`, () => HttpResponse.json(TAKEN, { status: 409 })),
    );

    const state = await updateCategoryAction(
      FORM,
      form({ groupUid: "g1", uid: "c1", name: "Kitchen", color: TYPED }),
    );

    expect(state.fieldErrors?.name).toBeTruthy();
  });
});

describe("deleteCategoryAction", () => {
  it("deletes the category", async () => {
    server.use(
      http.delete(`${BASE}/api/categories/c1`, () =>
        HttpResponse.json({ success: true, message: null, data: null }),
      ),
    );

    expect(await deleteCategoryAction(PRESS, form({ groupUid: "g1", uid: "c1" }))).toEqual(PRESS);
    expect(revalidatePath).toHaveBeenCalledWith(GROUP, "layout");
  });

  it("passes on the count of tasks still filed under it, which only it carries", async () => {
    server.use(
      http.delete(`${BASE}/api/categories/c1`, () =>
        HttpResponse.json(
          { success: false, message: "3 tasks are still using this category", data: null },
          { status: 409 },
        ),
      ),
    );

    const state = await deleteCategoryAction(PRESS, form({ groupUid: "g1", uid: "c1" }));

    expect(state.error).toContain("3 tasks");
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it("says the generic line for a press carrying no label", async () => {
    expect(await deleteCategoryAction(PRESS, form({ groupUid: "g1" }))).toEqual({
      error: expect.any(String),
    });
  });
});

describe("createTagAction", () => {
  it("sends the tag with its colour", async () => {
    let sent: unknown = null;
    server.use(
      http.post(`${BASE}/api/tags`, async ({ request }) => {
        sent = await request.json();
        return HttpResponse.json({ success: true, message: null, data: { uid: "t1" } });
      }),
    );

    const state = await createTagAction(
      FORM,
      form({ groupUid: "g1", name: "Weekly", color: TYPED }),
    );

    expect(sent).toEqual({ groupUid: "g1", name: "Weekly", color: BLUE });
    expect(state).toEqual({ error: null, saved: true });
  });

  it("puts a taken name on the field", async () => {
    server.use(http.post(`${BASE}/api/tags`, () => HttpResponse.json(TAKEN, { status: 409 })));

    const state = await createTagAction(
      FORM,
      form({ groupUid: "g1", name: "Weekly", color: TYPED }),
    );

    expect(state.fieldErrors?.name).toBeTruthy();
  });
});

describe("updateTagAction", () => {
  it("sends the name and the colour, which is the whole of a tag", async () => {
    let sent: unknown = null;
    server.use(
      http.put(`${BASE}/api/tags/t1`, async ({ request }) => {
        sent = await request.json();
        return HttpResponse.json({ success: true, message: null, data: { uid: "t1" } });
      }),
    );

    const state = await updateTagAction(
      FORM,
      form({ groupUid: "g1", uid: "t1", name: "Weekly", color: TYPED }),
    );

    expect(sent).toEqual({ name: "Weekly", color: BLUE });
    expect(state).toEqual({ error: null, saved: true });
  });

  it("reports a save a member is not allowed to make", async () => {
    server.use(
      http.put(`${BASE}/api/tags/t1`, () =>
        HttpResponse.json(
          { success: false, message: "Only an admin may rename a tag", data: null },
          { status: 403 },
        ),
      ),
    );

    const state = await updateTagAction(
      FORM,
      form({ groupUid: "g1", uid: "t1", name: "Weekly", color: TYPED }),
    );

    expect(state.error).toBeTruthy();
    expect(state.saved).toBe(false);
  });
});

describe("deleteTagAction", () => {
  it("deletes the tag, whatever is carrying it", async () => {
    server.use(
      http.delete(`${BASE}/api/tags/t1`, () =>
        HttpResponse.json({ success: true, message: null, data: null }),
      ),
    );

    expect(await deleteTagAction(PRESS, form({ groupUid: "g1", uid: "t1" }))).toEqual(PRESS);
    expect(revalidatePath).toHaveBeenCalledWith(GROUP, "layout");
  });

  it("reports a failure on the row", async () => {
    server.use(
      http.delete(`${BASE}/api/tags/t1`, () =>
        HttpResponse.json({ success: false, message: "Nope", data: null }, { status: 500 }),
      ),
    );

    expect((await deleteTagAction(PRESS, form({ groupUid: "g1", uid: "t1" }))).error).toBeTruthy();
  });
});

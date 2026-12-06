import { describe, expect, it } from "vitest";
import {
  activeFilterCount,
  boardHref,
  boardHrefs,
  boardRequest,
  carriedFields,
  clearFiltersHref,
  editTaskHref,
  openTaskHref,
  roundHref,
  roundRef,
  undoneHref,
  DEFAULT_STATES,
  EDIT_TASK,
  narrowsBoard,
  NEW_TASK,
  UNDONE_ROUND,
  taskApiQuery,
  taskQuery,
  taskQueryParams,
} from "@/lib/tasks/filter/filter";
import type { TaskQuery } from "@/lib/tasks/filter/filter.types";

const MINE = "member-1";

function query(overrides: Partial<TaskQuery> = {}): TaskQuery {
  return {
    q: "",
    status: DEFAULT_STATES,
    who: { kind: "anyone" },
    categoryUid: null,
    tagUid: null,
    priority: [],
    overdue: false,
    sort: "due-asc",
    page: 1,
    size: 20,
    ...overrides,
  };
}

describe("taskQuery", () => {
  it("opens on the tasks still waiting, which is what no status means", () => {
    expect(taskQuery({}).status).toEqual(["open"]);
  });

  it("keeps the states it knows and drops the rest", () => {
    expect(taskQuery({ status: ["done", "nonsense", "archived"] }).status).toEqual([
      "done",
      "archived",
    ]);
  });

  it("falls back to the default when every state asked for is unknown", () => {
    expect(taskQuery({ status: ["nonsense"] }).status).toEqual(["open"]);
  });

  it.each([
    ["me", { kind: "me" }],
    ["free", { kind: "free" }],
    ["member-9", { kind: "member", memberUid: "member-9" }],
    ["", { kind: "anyone" }],
  ])("reads who=%j", (value, expected) => {
    expect(taskQuery({ who: value }).who).toEqual(expected);
  });

  it.each(["0", "-2", "1.5", "abc", ""])("treats page %j as the first page", (value) => {
    expect(taskQuery({ page: value }).page).toBe(1);
  });

  it.each(["", "   "])("treats a category of %j as none", (value) => {
    expect(taskQuery({ category: value }).categoryUid).toBeNull();
  });

  it("drops a label too long to be a uid, which the endpoint would refuse", () => {
    expect(taskQuery({ category: "c".repeat(65) }).categoryUid).toBeNull();
    expect(taskQuery({ tag: "t".repeat(64) }).tagUid).toHaveLength(64);
  });

  it("caps a pasted search at the length the backend refuses past", () => {
    expect(taskQuery({ q: "a".repeat(200) }).q).toHaveLength(100);
  });

  it("opens at the endpoint's own page size, which is what no size means", () => {
    expect(taskQuery({}).size).toBe(20);
  });

  it("keeps a size it offers and refuses one it does not", () => {
    expect(taskQuery({ size: "50" }).size).toBe(50);
    expect(taskQuery({ size: "37" }).size).toBe(20);
    expect(taskQuery({ size: "5000" }).size).toBe(20);
    expect(taskQuery({ size: "0" }).size).toBe(20);
  });

  it("falls back to due soonest for a sort it does not know", () => {
    expect(taskQuery({ sort: "cheapest" }).sort).toBe("due-asc");
  });
});

describe("taskQueryParams", () => {
  it("writes nothing at all for an untouched board", () => {
    expect(taskQueryParams(query()).toString()).toBe("");
  });

  it("writes no status for the default, which the endpoint assumes anyway", () => {
    expect(taskQueryParams(query({ status: ["open"] })).toString()).toBe("");
  });

  it("round-trips every axis it writes, keeping one value per repeated key", () => {
    const original = query({
      q: "floor",
      status: ["done", "archived"],
      who: { kind: "member", memberUid: "member-9" },
      categoryUid: "c-3",
      tagUid: "t-7",
      priority: ["high", "low"],
      overdue: true,
      sort: "name",
      page: 4,
    });

    const params = taskQueryParams(original);

    expect(taskQuery(Object.fromEntries(params.entries()) as Record<string, string>)).toEqual({
      ...original,
      status: ["archived"],
      priority: ["low"],
    });
  });

  it("repeats a key per state and per priority", () => {
    const params = taskQueryParams(query({ status: ["open", "done"], priority: ["high", "low"] }));

    expect(params.getAll("status")).toEqual(["open", "done"]);
    expect(params.getAll("priority")).toEqual(["high", "low"]);
  });
});

describe("taskQueryParams, on the page size", () => {
  it("writes nothing for the default, so an untouched board stays bare", () => {
    expect(taskQueryParams(query()).toString()).toBe("");
  });

  it("writes any other size", () => {
    expect(taskQueryParams(query({ size: 100 })).get("size")).toBe("100");
  });
});

describe("taskApiQuery", () => {
  it("never sends assignedToUid and unassigned together, which is a 400", () => {
    for (const who of [{ kind: "me" }, { kind: "free" }, { kind: "member", memberUid: "m" }]) {
      const params = taskApiQuery(query({ who: who as TaskQuery["who"] }), MINE);

      expect("assignedToUid" in params && "unassigned" in params).toBe(false);
    }
  });

  it("asks for the pool by the flag, never by a uid", () => {
    expect(taskApiQuery(query({ who: { kind: "free" } }), MINE)).toEqual({ unassigned: true });
  });

  it("resolves who=me to the reader's own membership", () => {
    expect(taskApiQuery(query({ who: { kind: "me" } }), MINE)).toEqual({ assignedToUid: MINE });
  });

  it("drops who=me rather than guessing when the membership is unknown", () => {
    expect(taskApiQuery(query({ who: { kind: "me" } }), null)).toEqual({});
  });

  it("sends no status for the default, so the endpoint applies its own", () => {
    expect(taskApiQuery(query(), MINE)).toEqual({});
  });

  it("expands a state into every status it stands for", () => {
    expect(taskApiQuery(query({ status: ["open", "done"] }), MINE).status).toEqual([
      "TODO",
      "IN_PROGRESS",
      "COMPLETED",
    ]);
  });

  it("counts pages from zero on the wire where a reader counts from one", () => {
    expect(taskApiQuery(query({ page: 3 }), MINE).page).toBe(2);
  });

  it("sends no page for the first one", () => {
    expect(taskApiQuery(query({ page: 1 }), MINE)).toEqual({});
  });

  it("sends no size for the default, so the endpoint applies its own", () => {
    expect(taskApiQuery(query(), MINE).size).toBeUndefined();
  });

  it("sends a size the reader asked for", () => {
    expect(taskApiQuery(query({ size: 50 }), MINE).size).toBe(50);
  });

  it("maps our tokens to the endpoint's enums", () => {
    const params = taskApiQuery(query({ priority: ["high"], sort: "priority" }), MINE);

    expect(params).toMatchObject({ priority: ["HIGH"], sort: "PRIORITY_HIGH_FIRST" });
  });
});

describe("narrowsBoard", () => {
  it.each([
    ["a search", { q: "floor" }],
    ["a status other than the default", { status: ["archived" as const] }],
    ["an assignee", { who: { kind: "me" as const } }],
    ["a category", { categoryUid: "c-3" }],
    ["a tag", { tagUid: "t-7" }],
    ["a priority", { priority: ["high" as const] }],
    ["the overdue flag", { overdue: true }],
  ])("counts %s", (_label, overrides) => {
    expect(narrowsBoard(query(overrides))).toBe(true);
  });

  it.each([
    ["a sort", { sort: "name" as const }],
    ["a page", { page: 3 }],
  ])("does not count %s, which hides no task", (_label, overrides) => {
    expect(narrowsBoard(query(overrides))).toBe(false);
  });
});

describe("boardHref", () => {
  const PATH = "/app/groups/g1";

  it("returns the bare path when the change leaves nothing to carry", () => {
    expect(boardHref(PATH, query({ sort: "name" }), { sort: "due-asc" })).toBe(PATH);
  });

  it("sends a narrowed board back to the first page", () => {
    expect(boardHref(PATH, query({ page: 4 }), { overdue: true })).toBe(`${PATH}?overdue=1`);
  });

  it("keeps the page when the page is what changed", () => {
    expect(boardHref(PATH, query({ overdue: true }), { page: 3 })).toBe(`${PATH}?overdue=1&page=3`);
  });

  it("keeps the size while sending a narrowed board back to the first page", () => {
    expect(boardHref(PATH, query({ page: 4, size: 50 }), { overdue: true })).toBe(
      `${PATH}?overdue=1&size=50`,
    );
  });

  it("keeps the axes it was not asked to change", () => {
    const href = boardHref(PATH, query({ q: "floor", sort: "name" }), { overdue: true });

    expect(href).toBe(`${PATH}?q=floor&overdue=1&sort=name`);
  });
});

describe("clearFiltersHref", () => {
  const PATH = "/app/groups/g1";

  it("takes every filter off an otherwise untouched board", () => {
    expect(clearFiltersHref(PATH, query({ overdue: true, sort: "name", page: 3 }))).toBe(PATH);
  });

  it("keeps the search, which has its own box to be cleared from", () => {
    expect(clearFiltersHref(PATH, query({ q: "bins", priority: ["high"] }))).toBe(`${PATH}?q=bins`);
  });

  it("keeps the size, a press about filters having no business resizing the board", () => {
    expect(clearFiltersHref(PATH, query({ size: 100, tagUid: "t-7" }))).toBe(`${PATH}?size=100`);
  });
});

describe("carriedFields", () => {
  it("carries every axis but the search and the page", () => {
    const fields = carriedFields(
      query({ q: "floor", page: 3, overdue: true, sort: "name", tagUid: "t-7" }),
    );

    expect(fields).toEqual([
      { name: "tag", value: "t-7" },
      { name: "overdue", value: "1" },
      { name: "sort", value: "name" },
    ]);
  });

  it("carries the size, which the panel's own submit would otherwise default", () => {
    expect(carriedFields(query({ size: 50 }))).toContainEqual({ name: "size", value: "50" });
  });

  it("carries one field per value of a repeated axis", () => {
    const fields = carriedFields(query({ priority: ["high", "low"] }));

    expect(fields).toEqual([
      { name: "priority", value: "high" },
      { name: "priority", value: "low" },
    ]);
  });
});

describe("openTaskHref", () => {
  const PATH = "/app/groups/g1";

  it("opens a task over an untouched board", () => {
    expect(openTaskHref(PATH, query(), "t1")).toBe(`${PATH}?task=t1`);
  });

  it("keeps the filter and the page, so closing it returns to the same board", () => {
    expect(openTaskHref(PATH, query({ overdue: true, page: 2 }), "t1")).toBe(
      `${PATH}?overdue=1&page=2&task=t1`,
    );
  });
});

describe("editTaskHref", () => {
  const PATH = "/app/groups/g1";

  it("opens a task on its editor, which a row cannot ask for any other way", () => {
    expect(editTaskHref(PATH, query(), "t1")).toBe(`${PATH}?task=t1&edit=1`);
  });

  it("keeps the filter, so discarding returns to the same board", () => {
    expect(editTaskHref(PATH, query({ overdue: true, page: 2 }), "t1")).toBe(
      `${PATH}?overdue=1&page=2&task=t1&edit=1`,
    );
  });
});

describe("activeFilterCount", () => {
  it("counts nothing on an untouched board", () => {
    expect(activeFilterCount(query())).toBe(0);
  });

  it("leaves the search out, which has its own box on the bar", () => {
    expect(activeFilterCount(query({ q: "floor" }))).toBe(0);
  });

  it("counts a sort, which the panel also holds", () => {
    expect(activeFilterCount(query({ sort: "name" }))).toBe(1);
  });

  it("counts one per axis, not one per value", () => {
    expect(activeFilterCount(query({ priority: ["high", "low"], overdue: true }))).toBe(2);
  });

  it("does not count the default status", () => {
    expect(activeFilterCount(query({ status: ["open"] }))).toBe(0);
  });
});

describe("roundRef", () => {
  it("takes the uid as it stands, reading nothing into it", () => {
    expect(roundRef("c7")).toBe("c7");
  });

  it("opens the task rather than a round for a parameter naming none", () => {
    expect(roundRef("")).toBeNull();
    expect(roundRef("   ")).toBeNull();
  });

  it("refuses one too long to be a uid, which the backend would 400", () => {
    expect(roundRef("c".repeat(65))).toBeNull();
  });
});

describe("roundHref", () => {
  it("hangs the round off the task's own link", () => {
    expect(roundHref("/app/groups/g1?task=t1", "c7")).toBe("/app/groups/g1?task=t1&round=c7");
  });

  it("encodes the uid, which is opaque", () => {
    expect(roundHref("/app/groups/g1?task=t1", "a?b")).toBe("/app/groups/g1?task=t1&round=a%3Fb");
  });
});

describe("undoneHref", () => {
  it("reports the undo on the task's own link, filter and all", () => {
    expect(undoneHref("/app/groups/g1?task=t1&sort=name")).toBe(
      "/app/groups/g1?task=t1&sort=name&undone=1",
    );
  });
});

describe("boardRequest", () => {
  it("reads no task where the URL names none", () => {
    expect(boardRequest({})).toEqual({
      openUid: "",
      creating: false,
      round: null,
      editing: false,
      undone: false,
    });
  });

  it("reads the task to open", () => {
    const request = boardRequest({ task: "t1" });

    expect(request.openUid).toBe("t1");
    expect(request.creating).toBe(false);
  });

  it("leaves nothing to read for a task being created", () => {
    const request = boardRequest({ task: NEW_TASK });

    expect(request.openUid).toBe("");
    expect(request.creating).toBe(true);
  });

  it("reads the round, the editor and the undo", () => {
    const request = boardRequest({
      task: "t1",
      round: "c7",
      edit: EDIT_TASK,
      undone: UNDONE_ROUND,
    });

    expect(request.round).toBe("c7");
    expect(request.editing).toBe(true);
    expect(request.undone).toBe(true);
  });

  it("refuses a round too long to be a uid, which the backend would 400", () => {
    expect(boardRequest({ round: "c".repeat(65) }).round).toBeNull();
  });

  it("takes the first value of a param that arrived repeated", () => {
    expect(boardRequest({ task: ["t1", "t2"] }).openUid).toBe("t1");
  });

  it("asks for neither the editor nor the undo on any other value", () => {
    const request = boardRequest({ edit: "yes", undone: "0" });

    expect(request.editing).toBe(false);
    expect(request.undone).toBe(false);
  });
});

describe("boardHrefs", () => {
  it("sends the close press to the board behind the task", () => {
    const hrefs = boardHrefs("/app/groups/g1", taskQuery({ sort: "name" }), "t1");

    expect(hrefs.close).toBe("/app/groups/g1?sort=name");
    expect(hrefs.task).toBe("/app/groups/g1?sort=name&task=t1");
    expect(hrefs.undone).toBe("/app/groups/g1?sort=name&task=t1&undone=1");
  });

  it("keeps the page the task was opened from", () => {
    expect(boardHrefs("/app/groups/g1", taskQuery({ page: "3" }), "t1").close).toBe(
      "/app/groups/g1?page=3",
    );
  });

  it("closes an empty panel onto the board itself", () => {
    const hrefs = boardHrefs("/app/groups/g1", taskQuery({}), undefined);

    expect(hrefs.task).toBe("/app/groups/g1");
    expect(hrefs.close).toBe("/app/groups/g1");
  });
});

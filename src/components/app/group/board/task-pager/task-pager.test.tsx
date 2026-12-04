// @vitest-environment jsdom

import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { TaskPager } from "@/components/app/group/board/task-pager/task-pager";
import { DEFAULT_STATES } from "@/lib/tasks/filter/filter";
import type { TaskQuery } from "@/lib/tasks/filter/filter.types";

const PATH = "/app/groups/g1";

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

function renderPager(fields: Partial<Parameters<typeof TaskPager>[0]> = {}) {
  render(<TaskPager path={PATH} query={query()} totalPages={1} totalTasks={3} {...fields} />);
}

describe("TaskPager", () => {
  it("draws nothing for a board with no tasks on it", () => {
    const { container } = render(
      <TaskPager path={PATH} query={query()} totalPages={0} totalTasks={0} />,
    );

    expect(container).toBeEmptyDOMElement();
  });

  it("offers the size on a single page, where there is nothing to step through", () => {
    renderPager();

    expect(screen.getByRole("button", { name: "Tasks per page: 20" })).toBeVisible();
    expect(screen.queryByText(/Page 1 of/)).toBeNull();
  });

  it("says which page of how many it is on", () => {
    renderPager({ query: query({ page: 3 }), totalPages: 5, totalTasks: 83 });

    expect(screen.getByText(/Page 3 of 5/)).toBeVisible();
  });

  it("offers only the way forward on the first page", () => {
    renderPager({ query: query(), totalPages: 5, totalTasks: 83 });

    expect(screen.getByRole("link", { name: "Next" })).toBeVisible();
    expect(screen.queryByRole("link", { name: "Previous" })).toBeNull();
  });

  it("offers only the way back on the last page", () => {
    renderPager({ query: query({ page: 5 }), totalPages: 5, totalTasks: 83 });

    expect(screen.getByRole("link", { name: "Previous" })).toBeVisible();
    expect(screen.queryByRole("link", { name: "Next" })).toBeNull();
  });

  it("steps one page at a time in each direction", () => {
    renderPager({ query: query({ page: 3 }), totalPages: 5, totalTasks: 83 });

    expect(screen.getByRole("link", { name: "Previous" })).toHaveAttribute(
      "href",
      `${PATH}?page=2`,
    );
    expect(screen.getByRole("link", { name: "Next" })).toHaveAttribute("href", `${PATH}?page=4`);
  });

  it("keeps the filter and the size in both steps", () => {
    renderPager({
      query: query({ page: 2, size: 50, overdue: true }),
      totalPages: 4,
      totalTasks: 180,
    });

    expect(screen.getByRole("link", { name: "Next" })).toHaveAttribute(
      "href",
      `${PATH}?overdue=1&page=3&size=50`,
    );
  });

  it("counts nothing: the total is the bar's, not the pager's", () => {
    renderPager({ query: query({ page: 2 }), totalPages: 5, totalTasks: 83 });

    expect(screen.queryByText(/83/)).toBeNull();
  });
});

// @vitest-environment jsdom

import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { PageSizeMenu } from "@/components/app/group/board/task-pager/page-size-menu";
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

describe("PageSizeMenu", () => {
  it("names the size in force and nothing else until it is opened", () => {
    render(<PageSizeMenu path={PATH} query={query({ size: 50 })} />);

    expect(screen.getByRole("button", { name: "Tasks per page: 50" })).toHaveTextContent(
      "50 per page",
    );
    expect(screen.queryByRole("link")).toBeNull();
  });

  it("marks the default so a reader can get back to it", async () => {
    render(<PageSizeMenu path={PATH} query={query({ size: 50 })} />);
    await userEvent.click(screen.getByRole("button"));

    expect(screen.getByRole("link", { name: "20 (default)" })).toBeVisible();
  });

  it("leaves the default off the URL and names every other size", async () => {
    render(<PageSizeMenu path={PATH} query={query({ size: 50 })} />);
    await userEvent.click(screen.getByRole("button"));

    expect(screen.getByRole("link", { name: "20 (default)" })).toHaveAttribute("href", PATH);
    expect(screen.getByRole("link", { name: "100" })).toHaveAttribute("href", `${PATH}?size=100`);
  });

  it("returns to the first page, since page four of ten is not page four of two", async () => {
    render(<PageSizeMenu path={PATH} query={query({ page: 4, size: 10 })} />);
    await userEvent.click(screen.getByRole("button"));

    expect(screen.getByRole("link", { name: "50" })).toHaveAttribute("href", `${PATH}?size=50`);
  });

  it("keeps whatever narrows the board", async () => {
    render(<PageSizeMenu path={PATH} query={query({ overdue: true, sort: "name" })} />);
    await userEvent.click(screen.getByRole("button"));

    expect(screen.getByRole("link", { name: "100" })).toHaveAttribute(
      "href",
      `${PATH}?overdue=1&sort=name&size=100`,
    );
  });

  it("says which size is current", async () => {
    render(<PageSizeMenu path={PATH} query={query({ size: 10 })} />);
    await userEvent.click(screen.getByRole("button"));

    expect(screen.getByRole("link", { name: "10" })).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("link", { name: "100" })).not.toHaveAttribute("aria-current");
  });

  it("closes on the size it was asked for, a navigation leaving it mounted", async () => {
    render(<PageSizeMenu path={PATH} query={query()} />);
    await userEvent.click(screen.getByRole("button"));
    await userEvent.click(screen.getByRole("link", { name: "50" }));

    expect(screen.queryByRole("link")).toBeNull();
    expect(screen.getByRole("button")).toHaveAttribute("aria-expanded", "false");
  });
});

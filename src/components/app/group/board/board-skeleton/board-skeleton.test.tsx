// @vitest-environment jsdom

import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { BoardSkeleton } from "@/components/app/group/board/board-skeleton/board-skeleton";
import type { BoardView } from "@/lib/tasks/view/view.types";

const VIEWS: BoardView[] = ["list", "cards"];

describe("BoardSkeleton", () => {
  it.each(VIEWS)("keeps the %s placeholder out of the accessible tree", (view) => {
    render(<BoardSkeleton view={view} />);

    expect(screen.queryByRole("list")).not.toBeInTheDocument();
    expect(screen.queryAllByRole("listitem")).toHaveLength(0);
  });

  it.each(VIEWS)("stands in six places in the %s layout", (view) => {
    const { container } = render(<BoardSkeleton view={view} />);

    expect(container.querySelectorAll("li")).toHaveLength(6);
  });
});

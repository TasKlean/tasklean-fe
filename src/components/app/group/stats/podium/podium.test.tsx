// @vitest-environment jsdom

import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Podium } from "@/components/app/group/stats/podium/podium";
import type { ShareRow } from "@/lib/stats/share/share.types";

function row(
  name: string,
  minutes: number,
  roundsDone: number,
  rank: number,
  tied = false,
): ShareRow {
  return {
    share: {
      member: { memberUid: `m-${name}`, name, lastName: "Novak" },
      minutes,
      roundsDone,
      former: false,
    },
    rank,
    tied,
    percent: 0,
  };
}

describe("Podium", () => {
  it("draws a step per row, in the order they are read in", () => {
    render(
      <Podium
        rows={[row("Ana", 185, 9, 1), row("Mark", 136, 8, 2), row("Jan", 28, 2, 3)]}
        by="minutes"
      />,
    );

    expect(screen.getAllByRole("listitem")).toHaveLength(3);
    expect(screen.getByText("Ana")).toBeInTheDocument();
    expect(screen.getByText("Jan")).toBeInTheDocument();
  });

  it("names the place and the whole name, which the step itself has no room for", () => {
    render(<Podium rows={[row("Ana", 185, 9, 1), row("Mark", 136, 8, 2)]} by="minutes" />);

    expect(screen.getByText(/Place 1, Ana Novak/)).toBeInTheDocument();
    expect(screen.getByText(/Place 2, Mark Novak/)).toBeInTheDocument();
  });

  it("says a tie is a joint place", () => {
    render(<Podium rows={[row("Ana", 100, 4, 1), row("Mark", 100, 3, 1, true)]} by="minutes" />);

    expect(screen.getByText(/Joint place 1, Mark Novak/)).toBeInTheDocument();
  });

  it("shows the figure the ranking was read by", () => {
    render(<Podium rows={[row("Ana", 185, 9, 1), row("Mark", 136, 8, 2)]} by="rounds" />);

    expect(screen.getByText("9 rounds")).toBeInTheDocument();
    expect(screen.queryByText("3h 05m")).not.toBeInTheDocument();
  });
});

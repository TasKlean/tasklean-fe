// @vitest-environment jsdom

import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { ShareList } from "@/components/app/group/stats/share-list/share-list";
import type { ShareTable, ShareTitle } from "@/lib/stats/share/share.types";
import type { MemberShare } from "@/lib/stats/stats.types";
import type { StatsFilter } from "@/lib/stats/window/window.types";

const PATH = "/app/groups/g1/stats";

function share(
  uid: string,
  name: string,
  minutes: number,
  roundsDone: number,
  former = false,
): MemberShare {
  return { member: { memberUid: uid, name, lastName: "Novak" }, minutes, roundsDone, former };
}

function table(fields: Partial<ShareTable> = {}): ShareTable {
  return {
    rows: [
      { share: share("m1", "Ana", 185, 9), rank: 1, tied: false, percent: 60 },
      { share: share("m2", "Mark", 120, 6), rank: 2, tied: false, percent: 40 },
    ],
    former: [],
    fairPercent: 50,
    ...fields,
  };
}

function filter(fields: Partial<StatsFilter> = {}): StatsFilter {
  return { range: "week", from: "", to: "", by: "minutes", ...fields };
}

const TITLES: ShareTitle[] = [
  { kind: "minutes", label: "Most minutes", memberUid: "m1", name: "Ana Novak", detail: "3h 05m" },
];

describe("ShareList", () => {
  it("draws a row per member with their share", () => {
    render(<ShareList path={PATH} filter={filter()} table={table()} titles={[]} />);

    expect(screen.getByText("Ana Novak")).toBeInTheDocument();
    expect(screen.getByText("60%")).toBeInTheDocument();
    expect(screen.getByText("9 rounds, 3h 05m")).toBeInTheDocument();
  });

  it("says which row is the reader's own", () => {
    render(
      <ShareList path={PATH} filter={filter()} table={table()} titles={[]} myMemberUid="m2" />,
    );

    expect(screen.getByText("(you)")).toBeInTheDocument();
  });

  it("wears the title a member earned beside their name", () => {
    render(<ShareList path={PATH} filter={filter()} table={table()} titles={TITLES} />);

    expect(screen.getByText("Most minutes")).toBeInTheDocument();
  });

  it("names what the percentage is of, which the figure asked for decides", () => {
    render(<ShareList path={PATH} filter={filter({ by: "rounds" })} table={table()} titles={[]} />);

    expect(screen.getAllByText("of rounds")).toHaveLength(2);
  });

  it("offers the other figure as a link that keeps the window", () => {
    render(
      <ShareList path={PATH} filter={filter({ range: "month" })} table={table()} titles={[]} />,
    );

    expect(screen.getByRole("link", { name: "By rounds" })).toHaveAttribute(
      "href",
      `${PATH}?range=month&by=rounds`,
    );
  });

  it("marks the even split only where one is worth aiming at", () => {
    render(<ShareList path={PATH} filter={filter()} table={table()} titles={[]} />);
    expect(screen.getByText(/even split, 50% each/)).toBeInTheDocument();

    render(
      <ShareList
        path={PATH}
        filter={filter()}
        table={table({
          rows: [{ share: share("m1", "Ana", 10, 1), rank: 1, tied: false, percent: 100 }],
          fairPercent: 100,
        })}
        titles={[]}
      />,
    );
    expect(screen.queryByText(/even split, 100% each/)).not.toBeInTheDocument();
  });

  it("keeps the people who have left behind a press of their own", async () => {
    render(
      <ShareList
        path={PATH}
        filter={filter()}
        table={table({ former: [share("m9", "Tim", 60, 3, true)] })}
        titles={[]}
      />,
    );

    const press = screen.getByRole("button", { name: "Past members (1)" });
    expect(press).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByText("Tim Novak")).not.toBeInTheDocument();

    await userEvent.click(press);

    expect(press).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByText("Tim Novak")).toBeInTheDocument();
    expect(screen.getByText("Left the group")).toBeInTheDocument();
  });

  it("draws no block at all where nobody has left", () => {
    render(<ShareList path={PATH} filter={filter()} table={table()} titles={[]} />);

    expect(screen.queryByRole("button", { name: /Past members/ })).not.toBeInTheDocument();
  });
});

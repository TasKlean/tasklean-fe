// @vitest-environment jsdom

import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { RangePicker } from "@/components/app/group/stats/range-picker/range-picker";
import type { StatsFilter } from "@/lib/stats/window/window.types";

const PATH = "/app/groups/g1/stats";

const SHOWN = { from: "2026-11-30", to: "2026-12-06" };

function filter(fields: Partial<StatsFilter> = {}): StatsFilter {
  return { range: "week", from: "", to: "", by: "minutes", ...fields };
}

describe("RangePicker", () => {
  it("names the days the window actually covers", () => {
    render(<RangePicker path={PATH} filter={filter()} shown={SHOWN} />);

    expect(screen.getByRole("button", { name: /30 Nov 2026 to 6 Dec 2026/ })).toBeInTheDocument();
  });

  it("marks the window on screen and leaves the bare path for the default", () => {
    render(<RangePicker path={PATH} filter={filter()} shown={SHOWN} />);

    expect(screen.getByRole("link", { name: "This week" })).toHaveAttribute("aria-current", "true");
    expect(screen.getByRole("link", { name: "This week" })).toHaveAttribute("href", PATH);
    expect(screen.getByRole("link", { name: "Last week" })).toHaveAttribute(
      "href",
      `${PATH}?range=last-week`,
    );
  });

  it("keeps the figure the rankings are read by on every window", () => {
    render(<RangePicker path={PATH} filter={filter({ by: "rounds" })} shown={SHOWN} />);

    expect(screen.getByRole("link", { name: "This month" })).toHaveAttribute(
      "href",
      `${PATH}?range=month&by=rounds`,
    );
  });

  it("names the window a phone's pill is holding", () => {
    render(<RangePicker path={PATH} filter={filter({ range: "all" })} shown={SHOWN} />);

    expect(screen.getByRole("button", { name: "Window: All time" })).toBeInTheDocument();
  });

  it("offers the four windows from the phone's pill too", async () => {
    render(<RangePicker path={PATH} filter={filter()} shown={SHOWN} />);

    await userEvent.click(screen.getByRole("button", { name: "Window: This week" }));

    expect(screen.getAllByRole("link", { name: "This month" })).toHaveLength(2);
  });

  it("posts the days to the page's own path, carrying the figure as a field", async () => {
    render(<RangePicker path={PATH} filter={filter({ by: "rounds" })} shown={SHOWN} />);

    await userEvent.click(screen.getByRole("button", { name: /30 Nov 2026/ }));

    const form = screen.getByRole("form", { name: "A window of your own" });
    expect(form).toHaveAttribute("action", PATH);
    expect(form.querySelector('input[name="by"]')).toHaveValue("rounds");
  });

  it("leaves the figure out of the form while it is the default", async () => {
    render(<RangePicker path={PATH} filter={filter()} shown={SHOWN} />);

    await userEvent.click(screen.getByRole("button", { name: /30 Nov 2026/ }));

    const form = screen.getByRole("form", { name: "A window of your own" });
    expect(form.querySelector('input[name="by"]')).toBeNull();
  });

  it("closes the phone's dropdown on the window it was asked for", async () => {
    render(<RangePicker path={PATH} filter={filter()} shown={SHOWN} />);
    await userEvent.click(screen.getByRole("button", { name: /^Window:/ }));
    const menu = screen.getByRole("list", { name: "Window" });
    await userEvent.click(within(menu).getByRole("link", { name: "This month" }));

    expect(screen.getByRole("button", { name: /^Window:/ })).toHaveAttribute(
      "aria-expanded",
      "false",
    );
  });
});

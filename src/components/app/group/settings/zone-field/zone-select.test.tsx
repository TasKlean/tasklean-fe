// @vitest-environment jsdom

import { useState } from "react";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { ZoneSelect } from "@/components/app/group/settings/zone-field/zone-select";

const REGIONS = [
  {
    region: "Europe",
    options: [
      { value: "Europe/Ljubljana", label: "Ljubljana (UTC+01:00)" },
      { value: "Europe/Kiev", label: "Kyiv (UTC+02:00)" },
      { value: "Europe/London", label: "London (UTC+00:00)" },
    ],
  },
  {
    region: "Pacific",
    options: [{ value: "Pacific/Auckland", label: "Auckland (UTC+13:00)" }],
  },
];

function Harness({ start = "Europe/Ljubljana" }: { start?: string }) {
  const [zone, setZone] = useState(start);

  return (
    <form>
      <label htmlFor="z">Time zone</label>
      <ZoneSelect id="z" name="timeZone" regions={REGIONS} value={zone} onChange={setZone} />
    </form>
  );
}

function posted(): string | null {
  return document.querySelector("[name=timeZone]")?.getAttribute("value") ?? null;
}

describe("ZoneSelect", () => {
  it("posts the zone through a hidden field, so a form with no JavaScript carries it", () => {
    render(<Harness />);

    expect(posted()).toBe("Europe/Ljubljana");
    expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
  });

  it("opens on a press and offers every zone, under its own region", async () => {
    const user = userEvent.setup({ delay: null });
    render(<Harness />);

    await user.click(screen.getByLabelText("Time zone"));

    expect(screen.getAllByRole("option")).toHaveLength(4);
    expect(screen.getByRole("group", { name: "Pacific" })).toBeInTheDocument();
  });

  it("narrows to what is typed, which is what makes a long list bearable", async () => {
    const user = userEvent.setup({ delay: null });
    render(<Harness />);

    await user.click(screen.getByLabelText("Time zone"));
    await user.type(screen.getByRole("combobox"), "auck");

    expect(screen.getAllByRole("option")).toHaveLength(1);
    expect(screen.getByRole("option", { name: /Auckland/ })).toBeInTheDocument();
  });

  it("finds a city by the name the browser still stores it under", async () => {
    const user = userEvent.setup({ delay: null });
    render(<Harness />);

    await user.click(screen.getByLabelText("Time zone"));
    await user.type(screen.getByRole("combobox"), "kiev");

    expect(screen.getByRole("option", { name: /Kyiv/ })).toBeInTheDocument();
  });

  it("says so rather than showing an empty list", async () => {
    const user = userEvent.setup({ delay: null });
    render(<Harness />);

    await user.click(screen.getByLabelText("Time zone"));
    await user.type(screen.getByRole("combobox"), "zzz");

    expect(screen.queryAllByRole("option")).toHaveLength(0);
    expect(screen.getByText(/No time zones match/)).toBeInTheDocument();
  });

  it("takes a zone from the keyboard alone and closes on it", async () => {
    const user = userEvent.setup({ delay: null });
    render(<Harness />);

    await user.click(screen.getByLabelText("Time zone"));
    await user.type(screen.getByRole("combobox"), "london");
    await user.keyboard("{Enter}");

    expect(posted()).toBe("Europe/London");
    expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
  });

  it("moves through the list with the arrows", async () => {
    const user = userEvent.setup({ delay: null });
    render(<Harness />);

    await user.click(screen.getByLabelText("Time zone"));
    await user.keyboard("{ArrowDown}{Enter}");

    expect(posted()).toBe("Europe/Kiev");
  });

  it("opens on the zone already held, not at the top of the list", async () => {
    const user = userEvent.setup({ delay: null });
    render(<Harness start="Pacific/Auckland" />);

    await user.click(screen.getByLabelText("Time zone"));

    expect(screen.getByRole("option", { name: /Auckland/ })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    expect(screen.getByRole("combobox")).toHaveAttribute(
      "aria-activedescendant",
      screen.getByRole("option", { name: /Auckland/ }).id,
    );
  });

  it("closes on Escape without taking anything", async () => {
    const user = userEvent.setup({ delay: null });
    render(<Harness />);

    await user.click(screen.getByLabelText("Time zone"));
    await user.keyboard("{Escape}");

    expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
    expect(posted()).toBe("Europe/Ljubljana");
  });

  it("never submits the form it sits in, which Enter in a text field would", async () => {
    const user = userEvent.setup({ delay: null });
    let submits = 0;
    render(
      <form onSubmit={() => (submits += 1)}>
        <label htmlFor="z">Time zone</label>
        <ZoneSelect
          id="z"
          name="timeZone"
          regions={REGIONS}
          value="Europe/Kiev"
          onChange={() => {}}
        />
      </form>,
    );

    await user.click(screen.getByLabelText("Time zone"));
    await user.type(screen.getByRole("combobox"), "zzz");
    await user.keyboard("{Enter}");

    expect(submits).toBe(0);
  });
});

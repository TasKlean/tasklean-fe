// @vitest-environment jsdom

import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { ZoneField } from "@/components/app/group/settings/zone-field/zone-field";

const REGIONS = [
  {
    region: "Europe",
    options: [
      { value: "Europe/Ljubljana", label: "Ljubljana (UTC+01:00)" },
      { value: "Europe/London", label: "London (UTC+00:00)" },
    ],
  },
  {
    region: "Asia",
    options: [{ value: "Asia/Calcutta", label: "Kolkata (UTC+05:30)" }],
  },
  {
    region: "Pacific",
    options: [{ value: "Pacific/Auckland", label: "Auckland (UTC+13:00)" }],
  },
];

const BASE = {
  regions: REGIONS,
  current: "Europe/Ljubljana",
  readerZone: "Europe/Ljubljana",
  readerLabel: "Ljubljana (UTC+01:00)",
  now: new Date("2027-01-20T12:00:00Z"),
};

const NAMES: Record<string, RegExp> = {
  "Europe/Ljubljana": /Ljubljana/,
  "Europe/London": /London/,
  "Asia/Calcutta": /Kolkata/,
  "Pacific/Auckland": /Auckland/,
};

type User = ReturnType<typeof userEvent.setup>;

async function pick(user: User, zone: string) {
  await user.click(screen.getByLabelText("Time zone"));
  await user.click(screen.getByRole("option", { name: NAMES[zone] }));
}

function keepTimesValues(): string[] {
  return [...document.querySelectorAll<HTMLInputElement>("[name=keepTaskTimes]")]
    .filter((field) => field.type !== "radio" || field.checked)
    .map((field) => field.value);
}

describe("ZoneField", () => {
  it("starts on the group's own zone, named rather than spelled as a path", () => {
    render(<ZoneField {...BASE} />);

    expect(screen.getByLabelText("Time zone")).toHaveTextContent("Ljubljana (UTC+01:00)");
    expect(document.querySelector("[name=timeZone]")).toHaveAttribute("value", "Europe/Ljubljana");
  });

  it("asks nothing while the zone has not moved, and still posts keeping the times", () => {
    render(<ZoneField {...BASE} />);

    expect(screen.queryByRole("radio", { name: /keep times/i })).not.toBeInTheDocument();
    expect(keepTimesValues()).toEqual(["true"]);
  });

  it("asks what to do once the zone moves, keeping the times by default", async () => {
    const user = userEvent.setup({ delay: null });
    render(<ZoneField {...BASE} />);

    await pick(user, "Pacific/Auckland");

    expect(screen.getByRole("radio", { name: /keep times/i })).toBeChecked();
    expect(keepTimesValues()).toEqual(["true"]);
  });

  it("posts false where the reader asks to keep the moments instead", async () => {
    const user = userEvent.setup({ delay: null });
    render(<ZoneField {...BASE} />);

    await pick(user, "Pacific/Auckland");
    await user.click(screen.getByRole("radio", { name: /shift times/i }));

    expect(keepTimesValues()).toEqual(["false"]);
  });

  it("stops asking where the zone is put back to the group's own", async () => {
    const user = userEvent.setup({ delay: null });
    render(<ZoneField {...BASE} />);

    await pick(user, "Pacific/Auckland");
    await pick(user, "Europe/Ljubljana");

    expect(screen.queryByRole("radio", { name: /keep times/i })).not.toBeInTheDocument();
  });

  it("works the example through the move, in the zones actually picked", async () => {
    const user = userEvent.setup({ delay: null });
    render(<ZoneField {...BASE} current="Pacific/Auckland" />);

    await pick(user, "Europe/Ljubljana");
    await user.click(screen.getByRole("radio", { name: /shift times/i }));

    expect(screen.getByText("A task due at 20:00 reads 08:00 in Ljubljana.")).toBeInTheDocument();
  });

  it("says what the reader will see, which moves the other way", async () => {
    const user = userEvent.setup({ delay: null });
    render(<ZoneField {...BASE} />);

    await pick(user, "Europe/London");

    expect(
      screen.getByText("A task due at 20:00 still reads 20:00 in London."),
    ).toBeInTheDocument();
    expect(screen.getByText("On your own clock it moves to 21:00.")).toBeInTheDocument();

    await user.click(screen.getByRole("radio", { name: /shift times/i }));

    expect(screen.getByText("A task due at 20:00 reads 19:00 in London.")).toBeInTheDocument();
    expect(screen.getByText("On your own clock it still reads 20:00.")).toBeInTheDocument();
  });

  it("says nothing about the reader's own clock where it is the group's", async () => {
    const user = userEvent.setup({ delay: null });
    render(<ZoneField {...BASE} current="Pacific/Auckland" />);

    await pick(user, "Europe/Ljubljana");

    expect(screen.queryByText(/your own clock/)).not.toBeInTheDocument();
  });

  it("names a zone by the city, not by the path the browser still calls it", async () => {
    const user = userEvent.setup({ delay: null });
    render(<ZoneField {...BASE} />);

    await pick(user, "Asia/Calcutta");
    await user.click(screen.getByRole("radio", { name: /shift times/i }));

    expect(
      screen.getByText("A task due at 20:00 reads 00:30 the next day in Kolkata."),
    ).toBeInTheDocument();
  });

  it("says so where the move takes a task onto another day", async () => {
    const user = userEvent.setup({ delay: null });
    render(<ZoneField {...BASE} current="Europe/London" />);

    await pick(user, "Pacific/Auckland");
    await user.click(screen.getByRole("radio", { name: /shift times/i }));

    expect(screen.getByText(/the next day/)).toBeInTheDocument();
  });

  it("keeps the example honest about the choice in force", async () => {
    const user = userEvent.setup({ delay: null });
    render(<ZoneField {...BASE} current="Pacific/Auckland" />);

    await pick(user, "Europe/Ljubljana");

    expect(screen.getByText(/still reads 20:00/)).toBeInTheDocument();

    await user.click(screen.getByRole("radio", { name: /shift times/i }));

    expect(screen.queryByText(/still reads 20:00/)).not.toBeInTheDocument();
  });

  it("announces the example, being worked out from the segment above it", async () => {
    const user = userEvent.setup({ delay: null });
    render(<ZoneField {...BASE} current="Pacific/Auckland" />);

    await pick(user, "Europe/Ljubljana");

    expect(screen.getByRole("status")).toHaveTextContent(/still reads 20:00/);
  });

  it("offers this browser's zone as one press where it differs", async () => {
    const user = userEvent.setup({ delay: null });
    render(<ZoneField {...BASE} current="Pacific/Auckland" />);

    await user.click(screen.getByRole("button", { name: /use my zone/i }));

    expect(screen.getByLabelText("Time zone")).toHaveTextContent("Ljubljana (UTC+01:00)");
  });

  it("draws no such press where the field already holds this browser's zone", () => {
    render(<ZoneField {...BASE} />);

    expect(screen.queryByRole("button", { name: /use my zone/i })).not.toBeInTheDocument();
  });

  it("draws no such press where this browser reported no zone", () => {
    render(<ZoneField {...BASE} current="Pacific/Auckland" readerZone={null} readerLabel={null} />);

    expect(screen.queryByRole("button", { name: /use my zone/i })).not.toBeInTheDocument();
  });
});

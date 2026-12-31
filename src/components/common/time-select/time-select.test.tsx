// @vitest-environment jsdom

import { useState } from "react";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { TimeSelect } from "@/components/common/time-select/time-select";

function Harness({ start = "22:00", clearable = false }: { start?: string; clearable?: boolean }) {
  const [time, setTime] = useState(start);

  return (
    <form>
      <label htmlFor="t">Quiet from</label>
      <TimeSelect
        id="t"
        name="from"
        label="Quiet from"
        value={time}
        onChange={setTime}
        clearable={clearable}
      />
    </form>
  );
}

function posted(): string | null {
  return document.querySelector("[name=from]")?.getAttribute("value") ?? null;
}

describe("TimeSelect", () => {
  it("posts through a hidden field, so a form carries it", () => {
    render(<Harness />);

    expect(posted()).toBe("22:00");
    expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
  });

  it("offers every half hour and nothing between them", async () => {
    const user = userEvent.setup({ delay: null });
    render(<Harness />);

    await user.click(screen.getByLabelText("Quiet from"));

    expect(screen.getAllByRole("option")).toHaveLength(48);
    expect(screen.getByRole("option", { name: /^07:30/ })).toBeInTheDocument();
    expect(screen.queryByRole("option", { name: /07:15/ })).not.toBeInTheDocument();
  });

  it("opens on the time already held, not at midnight", async () => {
    const user = userEvent.setup({ delay: null });
    render(<Harness />);

    await user.click(screen.getByLabelText("Quiet from"));

    expect(screen.getByRole("combobox")).toHaveAttribute(
      "aria-activedescendant",
      screen.getByRole("option", { name: /^22:00/ }).id,
    );
  });

  it("takes a time and closes on it", async () => {
    const user = userEvent.setup({ delay: null });
    render(<Harness />);

    await user.click(screen.getByLabelText("Quiet from"));
    await user.click(screen.getByRole("option", { name: /^07:30/ }));

    expect(posted()).toBe("07:30");
    expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
  });

  it("moves with the arrows and takes one with Enter", async () => {
    const user = userEvent.setup({ delay: null });
    render(<Harness start="00:00" />);

    await user.click(screen.getByLabelText("Quiet from"));
    await user.keyboard("{ArrowDown}{Enter}");

    expect(posted()).toBe("00:30");
  });

  it("offers no empty row unless it is asked to", async () => {
    const user = userEvent.setup({ delay: null });
    render(<Harness />);

    await user.click(screen.getByLabelText("Quiet from"));

    expect(screen.queryByRole("option", { name: /No time/ })).not.toBeInTheDocument();
  });

  it("offers one where it is, and posts nothing for it", async () => {
    const user = userEvent.setup({ delay: null });
    render(<Harness clearable />);

    await user.click(screen.getByLabelText("Quiet from"));
    await user.click(screen.getByRole("option", { name: /No time/ }));

    expect(posted()).toBe("");
  });

  it("closes on Escape without taking anything", async () => {
    const user = userEvent.setup({ delay: null });
    render(<Harness />);

    await user.click(screen.getByLabelText("Quiet from"));
    await user.keyboard("{Escape}");

    expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
    expect(posted()).toBe("22:00");
  });
});

// @vitest-environment jsdom

import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { zoneRegions } from "@/lib/time/zone-options/zone-options";

type State = { error: string | null; done?: boolean };

const saveTimeZoneAction = vi.fn<(previous: unknown, data: FormData) => Promise<State>>(
  async () => ({ error: null, done: true }),
);

vi.mock("@/app/(app)/app/settings/time-zone/actions", () => ({
  saveTimeZoneAction: (previous: unknown, data: FormData) => saveTimeZoneAction(previous, data),
}));

import { TimeZoneForm } from "@/components/app/settings/time-zone/time-zone-form/time-zone-form";

const HEADING = <h2 key="h">Time zone</h2>;

const NOW = Date.parse("2026-12-30T10:00:00Z");

function renderForm(zone: string, deviceFixed: boolean) {
  return render(
    <TimeZoneForm
      heading={HEADING}
      zone={zone}
      deviceFixed={deviceFixed}
      regions={zoneRegions(new Date(NOW))}
      serverZone="Europe/Ljubljana"
      now={NOW}
    />,
  );
}

function posted(name: string): string | null {
  return document.querySelector(`[name=${name}]`)?.getAttribute("value") ?? null;
}

beforeEach(() => {
  saveTimeZoneAction.mockClear();
});

describe("TimeZoneForm", () => {
  it("will not save until something moves", () => {
    renderForm("Europe/Ljubljana", false);

    expect(screen.getByRole("button", { name: "Save time zone" })).toBeDisabled();
  });

  it("follows the device by default, and names the zone it found", () => {
    renderForm("Europe/Ljubljana", false);

    expect(screen.getByText(/^Ljubljana \(UTC/)).toBeInTheDocument();
    expect(posted("timeZone")).toBe("Europe/Ljubljana");
    expect(posted("deviceFixed")).toBe("false");
  });

  it("shows the device's zone as a value, never as something to press", () => {
    renderForm("Europe/Ljubljana", false);

    expect(screen.getByLabelText("Your time zone").tagName).toBe("OUTPUT");
  });

  it("posts the zone the account pinned, not this browser's", () => {
    renderForm("Pacific/Auckland", true);

    expect(posted("timeZone")).toBe("Pacific/Auckland");
    expect(posted("deviceFixed")).toBe("true");
  });

  it("opens the picker when a zone is chosen rather than followed", async () => {
    const user = userEvent.setup({ delay: null });
    renderForm("Europe/Ljubljana", false);

    await user.click(screen.getByText("Choose a zone"));

    expect(screen.getByLabelText("Your time zone")).toHaveAttribute("aria-haspopup", "listbox");
    expect(posted("deviceFixed")).toBe("true");
  });

  it("goes back to this device's own zone, which only the browser knows", async () => {
    const user = userEvent.setup({ delay: null });
    renderForm("Pacific/Auckland", true);

    await user.click(screen.getByText("This device"));

    expect(posted("timeZone")).toBe("Europe/Ljubljana");
    expect(posted("deviceFixed")).toBe("false");
  });

  it("reports a refusal where the save earns one", async () => {
    const user = userEvent.setup({ delay: null });
    saveTimeZoneAction.mockResolvedValueOnce({ error: "That time zone cannot be used." });
    renderForm("Europe/Ljubljana", false);

    // The press is dead until something moves, so the pin is what wakes it.
    await user.click(screen.getByText("Choose a zone"));
    await user.click(screen.getByRole("button", { name: "Save time zone" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("That time zone cannot be used.");
  });

  it("names the picked zone on the picker, so the choice is readable shut", () => {
    renderForm("Pacific/Auckland", true);

    expect(screen.getByLabelText("Your time zone")).toHaveTextContent(/^Auckland \(UTC/);
  });
});

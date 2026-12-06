// @vitest-environment jsdom

import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({ usePathname: () => "/app/groups/g1" }));

import { ShellRail } from "@/components/app/group/shell/shell-rail";

describe("ShellRail", () => {
  it("names the group it was read for", async () => {
    render(
      await ShellRail({
        uid: "g1",
        group: Promise.resolve({ group: { uid: "g1", name: "Flat 12" }, failure: null }),
      }),
    );

    expect(screen.getByRole("heading", { name: "Flat 12" })).toBeInTheDocument();
  });

  it("names a group the backend sent no name for", async () => {
    render(
      await ShellRail({
        uid: "g1",
        group: Promise.resolve({ group: { uid: "g1" }, failure: null }),
      }),
    );

    expect(screen.getByRole("heading", { name: "Untitled group" })).toBeInTheDocument();
  });

  it("draws nothing at all where the group would not load", async () => {
    const rail = await ShellRail({
      uid: "g1",
      group: Promise.resolve({ group: null, failure: "We could not reach TasKlean." }),
    });

    expect(rail).toBeNull();
  });
});

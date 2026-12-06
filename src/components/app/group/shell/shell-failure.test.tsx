// @vitest-environment jsdom

import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { ShellFailure } from "@/components/app/group/shell/shell-failure";

describe("ShellFailure", () => {
  it("reports the group that would not load, with the way back", async () => {
    render(
      await ShellFailure({
        group: Promise.resolve({ group: null, failure: "We could not reach TasKlean." }),
        className: "",
      }),
    );

    expect(screen.getByText("We could not reach TasKlean.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Back to your groups" })).toHaveAttribute(
      "href",
      "/app",
    );
  });

  it("draws nothing where the group loaded, so no section has it beside them", async () => {
    const failure = await ShellFailure({
      group: Promise.resolve({ group: { uid: "g1", name: "Flat 12" }, failure: null }),
      className: "",
    });

    expect(failure).toBeNull();
  });
});

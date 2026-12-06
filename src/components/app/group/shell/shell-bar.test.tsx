// @vitest-environment jsdom

import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({
  usePathname: () => "/app/groups/g1",
  useSearchParams: () => new URLSearchParams(),
}));

import { ShellBar } from "@/components/app/group/shell/shell-bar";

describe("ShellBar", () => {
  it("offers the invite control to an admin", async () => {
    render(
      await ShellBar({
        uid: "g1",
        group: Promise.resolve({
          group: { uid: "g1", myRole: "GROUP_ADMIN", inviteCode: "ABC123" },
          failure: null,
        }),
      }),
    );

    expect(screen.getByRole("button", { name: "Invite someone" })).toBeInTheDocument();
  });

  it("withholds the code from a member, whom the backend sends none", async () => {
    render(
      await ShellBar({
        uid: "g1",
        group: Promise.resolve({
          group: { uid: "g1", myRole: "GROUP_MEMBER", inviteCode: "ABC123" },
          failure: null,
        }),
      }),
    );

    expect(screen.queryByRole("button", { name: "Invite someone" })).not.toBeInTheDocument();
  });

  it("draws nothing at all where the group would not load", async () => {
    const bar = await ShellBar({
      uid: "g1",
      group: Promise.resolve({ group: null, failure: "We could not reach TasKlean." }),
    });

    expect(bar).toBeNull();
  });
});

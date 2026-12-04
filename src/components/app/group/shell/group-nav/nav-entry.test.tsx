// @vitest-environment jsdom

import { Tags } from "lucide-react";
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { NavEntry } from "@/components/app/group/shell/group-nav/nav-entry";

describe("NavEntry", () => {
  it("links a section that is built", () => {
    render(<NavEntry item={{ label: "Labels", icon: Tags, href: "/x" }} open={false} shape="" />);

    expect(screen.getByRole("link", { name: "Labels" })).toHaveAttribute("href", "/x");
  });

  it("names an entry in full, since a collapsed rail hides the label", () => {
    render(
      <NavEntry
        item={{ label: "Leave group", icon: Tags, href: "/x" }}
        open={false}
        shape=""
        away="lg:hidden"
      />,
    );

    expect(screen.getByRole("link", { name: "Leave group" })).toBeInTheDocument();
  });
});

// @vitest-environment jsdom

import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { SAVED, SaveStatus } from "@/components/common/save-status/save-status";

describe("SaveStatus", () => {
  it("reminds a reader that something is unsaved", () => {
    render(<SaveStatus dirty />);

    expect(screen.getByRole("status")).toHaveTextContent(/unsaved changes/i);
  });

  it("says what the last save did once there is nothing left to save", () => {
    render(<SaveStatus dirty={false} saved={SAVED} />);

    expect(screen.getByRole("status")).toHaveTextContent(SAVED);
  });

  it("puts the reminder ahead of the answer, which a draft has moved on from", () => {
    render(<SaveStatus dirty saved={SAVED} />);

    expect(screen.getByRole("status")).toHaveTextContent(/unsaved changes/i);
    expect(screen.getByRole("status")).not.toHaveTextContent(SAVED);
  });

  it("draws nothing at all while it has nothing to say", () => {
    const { container } = render(<SaveStatus dirty={false} />);

    expect(screen.queryByRole("status")).not.toBeInTheDocument();
    expect(container).toBeEmptyDOMElement();
  });
});

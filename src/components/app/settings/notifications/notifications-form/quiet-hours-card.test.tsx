// @vitest-environment jsdom

import { useState } from "react";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { QuietHoursCard } from "@/components/app/settings/notifications/notifications-form/quiet-hours-card";
import type { QuietHours } from "@/lib/notifications/settings/settings.types";

function Harness({ start }: { start: QuietHours }) {
  const [hours, setHours] = useState(start);

  return (
    <form>
      <QuietHoursCard hours={hours} disabled={false} onChange={setHours} />
    </form>
  );
}

function posted(name: string): string | null {
  return document.querySelector(`[name=${name}]`)?.getAttribute("value") ?? null;
}

const OFF: QuietHours = { start: null, end: null };

describe("QuietHoursCard", () => {
  it("posts two empty fields while it is off, which is how the PUT clears them", () => {
    render(<Harness start={OFF} />);

    expect(posted("quietHoursStart")).toBe("");
    expect(posted("quietHoursEnd")).toBe("");
    expect(screen.queryByLabelText("From")).not.toBeInTheDocument();
  });

  it("shows the pair it holds", () => {
    render(<Harness start={{ start: "22:00", end: "07:00" }} />);

    expect(screen.getByLabelText("From")).toHaveTextContent("22:00");
    expect(screen.getByLabelText("To")).toHaveTextContent("07:00");
  });

  it("switches on with both ends set, the endpoint refusing one without the other", async () => {
    const user = userEvent.setup({ delay: null });
    render(<Harness start={OFF} />);

    await user.click(screen.getByRole("checkbox", { name: "Quiet hours" }));

    expect(posted("quietHoursStart")).toBe("22:00");
    expect(posted("quietHoursEnd")).toBe("07:00");
  });

  it("switches off by clearing both, never one", async () => {
    const user = userEvent.setup({ delay: null });
    render(<Harness start={{ start: "22:00", end: "07:00" }} />);

    await user.click(screen.getByRole("checkbox", { name: "Quiet hours" }));

    expect(posted("quietHoursStart")).toBe("");
    expect(posted("quietHoursEnd")).toBe("");
  });

  it("takes a new end on the half hour", async () => {
    const user = userEvent.setup({ delay: null });
    render(<Harness start={{ start: "22:00", end: "07:00" }} />);

    await user.click(screen.getByLabelText("To"));
    await user.click(screen.getByRole("option", { name: /^08:30/ }));

    expect(posted("quietHoursEnd")).toBe("08:30");
    expect(posted("quietHoursStart")).toBe("22:00");
  });

  it("reads as off where only one end arrived, which it cannot draw", () => {
    render(<Harness start={{ start: "22:00", end: null }} />);

    expect(screen.getByRole("checkbox", { name: "Quiet hours" })).not.toBeChecked();
    expect(posted("quietHoursStart")).toBe("");
  });
});

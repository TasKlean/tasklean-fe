import { describe, expect, it } from "vitest";
import { parseNotificationPage } from "@/lib/validation/forms/notification-page.schema/notification-page.schema";

describe("parseNotificationPage", () => {
  it("drops a blank cursor rather than asking for an empty page", () => {
    const parsed = parseNotificationPage({ cursor: "" });

    expect(parsed.ok && parsed.values.cursor).toBeUndefined();
  });

  it("reads a null cursor as the first page, which is what a panel opens on", () => {
    const parsed = parseNotificationPage({ cursor: null, unreadOnly: false });

    expect(parsed.ok && parsed.values.cursor).toBeUndefined();
  });

  it("refuses a cursor longer than the backend's column", () => {
    expect(parseNotificationPage({ cursor: "c".repeat(129) }).ok).toBe(false);
  });

  it("carries the filter the cursor was issued under", () => {
    const parsed = parseNotificationPage({ cursor: "c1", unreadOnly: true });

    expect(parsed.ok && parsed.values).toEqual({ cursor: "c1", unreadOnly: true });
  });

  it("reads an absent filter as the whole list", () => {
    const parsed = parseNotificationPage({});

    expect(parsed.ok && parsed.values.unreadOnly).toBe(false);
  });
});

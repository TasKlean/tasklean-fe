import { describe, expect, it } from "vitest";
import { NOTIFICATION_EVENTS } from "@/lib/notifications/catalog/catalog";
import { hasTemplate, lineText, notificationLine } from "@/lib/notifications/labels/labels";
import type { NotificationResponse } from "@/lib/notifications/notifications.types";

function row(event: string, context = {}, aboutMe = false): NotificationResponse {
  return { uid: "n1", event, context, aboutMe };
}

const FULL = {
  actorName: "Dan",
  targetName: "Alice",
  taskName: "Bins",
  groupName: "Flat 3B",
};

describe("the templates", () => {
  it("cover every event the catalog holds", () => {
    const missing = NOTIFICATION_EVENTS.filter((event) => !hasTemplate(event));

    expect(missing).toEqual([]);
  });
});

describe("notificationLine, the reader as the subject", () => {
  it("says you when the row is about the reader", () => {
    expect(lineText(notificationLine(row("TASK_ASSIGNED", FULL, true)))).toBe(
      "Dan assigned you Bins in Flat 3B.",
    );
  });

  it("names the other person when it is not", () => {
    expect(lineText(notificationLine(row("TASK_ASSIGNED", FULL, false)))).toBe(
      "Dan assigned Bins to Alice in Flat 3B.",
    );
  });

  it("says you for a role change, which carries no actor in the catalog", () => {
    expect(
      lineText(notificationLine(row("MEMBER_ROLE_CHANGED", { groupName: "Flat 3B" }, true))),
    ).toBe("Your role in Flat 3B was changed.");
  });
});

describe("notificationLine, a missing actor", () => {
  it("drops to the actorless wording where the service has one", () => {
    expect(lineText(notificationLine(row("MEMBER_ADDED", { ...FULL, actorName: undefined })))).toBe(
      "Alice was added to Flat 3B.",
    );
  });

  it("stands in for an actor the backend named no name for", () => {
    expect(lineText(notificationLine(row("TASK_CLAIMED", { ...FULL, actorName: undefined })))).toBe(
      "Somebody claimed Bins in Flat 3B.",
    );
  });

  it("never sets a stand-in in bold, only a real name", () => {
    const line = notificationLine(row("TASK_CLAIMED", { taskName: "Bins", groupName: "Flat 3B" }));

    expect(line.filter((token) => token.emphasis === "name").map((token) => token.text)).toEqual([
      "Bins",
      "Flat 3B",
    ]);
  });
});

describe("notificationLine, the group as the subject", () => {
  it("names the group it is about", () => {
    expect(lineText(notificationLine(row("GROUP_UPDATED", FULL)))).toBe(
      "Dan updated the group Flat 3B.",
    );
  });

  it("drops an unnamed group rather than standing in for it twice", () => {
    expect(lineText(notificationLine(row("GROUP_UPDATED", { actorName: "Dan" })))).toBe(
      "Dan updated the group.",
    );
  });
});

describe("notificationLine, how many tasks came loose", () => {
  it("reads the singular", () => {
    expect(lineText(notificationLine(row("TASK_RELEASED", { ...FULL, taskCount: 1 })))).toBe(
      "1 task Alice was holding in Flat 3B needs a new owner.",
    );
  });

  it("reads the plural", () => {
    expect(lineText(notificationLine(row("TASK_RELEASED", { ...FULL, taskCount: 4 })))).toBe(
      "4 tasks Alice was holding in Flat 3B need a new owner.",
    );
  });
});

describe("notificationLine, an account notice", () => {
  it("reads in the second person and ignores aboutMe", () => {
    expect(lineText(notificationLine(row("PASSWORD_CHANGED", {}, false)))).toBe(
      "Your password was changed.",
    );
  });

  it("names the device where the notice carries one", () => {
    expect(lineText(notificationLine(row("NEW_DEVICE_SIGN_IN", { deviceName: "Pixel 9" })))).toBe(
      "New sign-in to your account from Pixel 9.",
    );
  });
});

describe("notificationLine, an event we have no copy for", () => {
  it("words it from its own constant rather than drawing a blank row", () => {
    expect(lineText(notificationLine(row("TASK_SOMETHING_NEW", { groupName: "Flat 3B" })))).toBe(
      "Task something new in Flat 3B.",
    );
  });

  it("reads without a group too", () => {
    expect(lineText(notificationLine(row("WHOLLY_UNKNOWN")))).toBe("Wholly unknown.");
  });

  it("says something happened when even the event is missing", () => {
    expect(lineText(notificationLine({ uid: "n1" }))).toBe("Something happened.");
  });
});

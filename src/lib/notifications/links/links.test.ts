import { describe, expect, it } from "vitest";
import { notificationHref } from "@/lib/notifications/links/links";

describe("notificationHref", () => {
  it("opens the task in the board's own panel", () => {
    expect(
      notificationHref({ event: "TASK_ASSIGNED", context: { groupUid: "g1", taskUid: "t1" } }),
    ).toBe("/app/groups/g1?task=t1");
  });

  it("falls back to the board where the event names no task", () => {
    expect(notificationHref({ event: "MEMBER_JOINED", context: { groupUid: "g1" } })).toBe(
      "/app/groups/g1",
    );
  });

  it("sends nobody into a group they can no longer open", () => {
    expect(notificationHref({ event: "GROUP_DELETED", context: { groupUid: "g1" } })).toBeNull();
    expect(
      notificationHref({ event: "MEMBER_REMOVED", context: { groupUid: "g1", taskUid: "t1" } }),
    ).toBeNull();
  });

  it("sends an account notice to the screen it is about", () => {
    expect(notificationHref({ event: "NEW_DEVICE_SIGN_IN", context: {} })).toBe(
      "/app/settings/devices",
    );
    expect(notificationHref({ event: "RECOVERY_CODE_USED", context: {} })).toBe(
      "/app/settings/two-factor",
    );
  });

  it("leads nowhere for a notice about an account with no session yet", () => {
    expect(notificationHref({ event: "WELCOME", context: {} })).toBeNull();
    expect(notificationHref({ event: "VERIFICATION_CODE_SENT" })).toBeNull();
  });

  it("encodes both uids so neither can become a path of its own", () => {
    expect(
      notificationHref({ event: "TASK_ASSIGNED", context: { groupUid: "a/b", taskUid: "c/d" } }),
    ).toBe("/app/groups/a%2Fb?task=c%2Fd");
  });

  it("leads nowhere when the row names no event", () => {
    expect(notificationHref({ uid: "n1" })).toBeNull();
  });
});

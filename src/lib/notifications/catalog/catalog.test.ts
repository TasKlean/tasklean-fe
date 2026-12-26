import { describe, expect, it } from "vitest";
import {
  ACCOUNT_EVENTS,
  GROUP_EVENTS,
  NOTIFICATION_EVENTS,
  isConfigurableEvent,
  leavesGroupUnreachable,
  notificationScope,
} from "@/lib/notifications/catalog/catalog";

describe("the notification catalog", () => {
  it("holds the 25 configurable events the backend declares", () => {
    expect(GROUP_EVENTS).toHaveLength(25);
  });

  it("holds the 16 account notices the backend declares", () => {
    expect(ACCOUNT_EVENTS).toHaveLength(16);
  });

  it("names no event twice", () => {
    expect(new Set(NOTIFICATION_EVENTS).size).toBe(NOTIFICATION_EVENTS.length);
  });
});

describe("leavesGroupUnreachable", () => {
  it("is true for the two events that end access to the group", () => {
    expect(leavesGroupUnreachable("GROUP_DELETED")).toBe(true);
    expect(leavesGroupUnreachable("MEMBER_REMOVED")).toBe(true);
  });

  it("is false for an event that leaves the group open", () => {
    expect(leavesGroupUnreachable("MEMBER_LEFT")).toBe(false);
  });
});

describe("isConfigurableEvent", () => {
  it("refuses an account notice, which no screen may offer a switch for", () => {
    expect(isConfigurableEvent("PASSWORD_CHANGED")).toBe(false);
  });

  it("allows a group event", () => {
    expect(isConfigurableEvent("TASK_ASSIGNED")).toBe(true);
  });
});

describe("notificationScope", () => {
  it("names the half each event belongs to", () => {
    expect(notificationScope("TASK_ASSIGNED")).toBe("group");
    expect(notificationScope("PASSWORD_CHANGED")).toBe("account");
  });

  it("answers for every event the catalog holds", () => {
    expect(NOTIFICATION_EVENTS.every((event) => notificationScope(event) !== null)).toBe(true);
  });

  it("guesses nothing about one the catalog has grown", () => {
    expect(notificationScope("TASK_FROBBED")).toBeNull();
  });
});

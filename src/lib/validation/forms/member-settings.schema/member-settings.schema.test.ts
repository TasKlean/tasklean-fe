import { describe, expect, it } from "vitest";
import { parseMemberSettings } from "@/lib/validation/forms/member-settings.schema/member-settings.schema";

const VALID = {
  memberUid: "m1",
  event: ["TASK_ASSIGNED", "TASK_DELETED"],
  notify: ["TASK_ASSIGNED"],
};

describe("parseMemberSettings", () => {
  it("takes the rows drawn and the rows kept", () => {
    const parsed = parseMemberSettings(VALID);

    expect(parsed.ok).toBe(true);
    expect(parsed.ok && parsed.values.notify).toEqual(["TASK_ASSIGNED"]);
  });

  it("takes a form where every row was turned off", () => {
    const parsed = parseMemberSettings({ ...VALID, notify: [] });

    expect(parsed.ok).toBe(true);
  });

  it("refuses a form with no membership, which no call could be made for", () => {
    const parsed = parseMemberSettings({ ...VALID, memberUid: "" });

    expect(parsed.ok).toBe(false);
  });

  it("refuses a name that is not shaped like an event", () => {
    const parsed = parseMemberSettings({ ...VALID, notify: ["drop table"] });

    expect(parsed.ok).toBe(false);
  });
});

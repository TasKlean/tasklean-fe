import { describe, expect, it } from "vitest";
import { parseNotificationSettings } from "@/lib/validation/forms/notification-settings.schema/notification-settings.schema";

const BASE = {
  event: ["TASK_ASSIGNED"],
  email: [],
  push: ["TASK_ASSIGNED"],
  quietHoursStart: "",
  quietHoursEnd: "",
};

describe("parseNotificationSettings", () => {
  it("takes the three lists a group of checkboxes submits", () => {
    const parsed = parseNotificationSettings(BASE);

    expect(parsed.ok && parsed.values.push).toEqual(["TASK_ASSIGNED"]);
  });

  it("reads an unset quiet hour as nothing, which is what the form posts", () => {
    const parsed = parseNotificationSettings(BASE);

    expect(parsed.ok && parsed.values.quietHoursStart).toBeUndefined();
  });

  it("carries a quiet hour through without reading its format", () => {
    const parsed = parseNotificationSettings({
      ...BASE,
      quietHoursStart: "22:00:00",
      quietHoursEnd: "07:00:00",
    });

    expect(parsed.ok && parsed.values.quietHoursStart).toBe("22:00:00");
  });

  it("takes no quiet hours at all, which is what most accounts post", () => {
    const parsed = parseNotificationSettings(BASE);

    expect(parsed.ok).toBe(true);
  });

  it("refuses one end without the other, which the endpoint refuses too", () => {
    const parsed = parseNotificationSettings({ ...BASE, quietHoursStart: "22:00" });

    expect(parsed.ok).toBe(false);
    expect(parsed.ok || parsed.errors.quietHoursEnd).toBeTruthy();
  });

  it("refuses a window that starts where it ends, which describes nothing", () => {
    const parsed = parseNotificationSettings({
      ...BASE,
      quietHoursStart: "22:00",
      quietHoursEnd: "22:00",
    });

    expect(parsed.ok).toBe(false);
  });

  it("takes an event the catalog has grown since this was written", () => {
    const parsed = parseNotificationSettings({ ...BASE, event: ["TASK_SOMETHING_NEW"] });

    expect(parsed.ok).toBe(true);
  });

  it("refuses a name that is not one of the backend's constants", () => {
    const parsed = parseNotificationSettings({ ...BASE, event: ["drop table"] });

    expect(parsed.ok).toBe(false);
  });

  it("parses with no intent, which is what the browser submits on its own", () => {
    const parsed = parseNotificationSettings(BASE);

    expect(parsed.ok && parsed.values.intent).toBeUndefined();
  });

  it("takes the reset press", () => {
    const parsed = parseNotificationSettings({ ...BASE, intent: "reset" });

    expect(parsed.ok && parsed.values.intent).toBe("reset");
  });
});

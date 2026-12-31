import { describe, expect, it } from "vitest";
import { clockTime } from "@/lib/time/clock/clock";

describe("clockTime", () => {
  it("keeps a time the picker already holds", () => {
    expect(clockTime("22:00")).toBe("22:00");
    expect(clockTime("00:30")).toBe("00:30");
    expect(clockTime("23:30")).toBe("23:30");
  });

  it("drops the seconds, which nothing pins the wire against", () => {
    expect(clockTime("22:00:00")).toBe("22:00");
    expect(clockTime("07:30:45")).toBe("07:30");
  });

  it("answers with nothing where there is no time", () => {
    expect(clockTime(undefined)).toBeNull();
    expect(clockTime(null)).toBeNull();
    expect(clockTime("")).toBeNull();
  });

  it("refuses a value that is not a time of day, which reaches a formatter", () => {
    expect(clockTime("25:00")).toBeNull();
    expect(clockTime("22:60")).toBeNull();
    expect(clockTime("7:30")).toBeNull();
    expect(clockTime("22:00 PM")).toBeNull();
  });
});

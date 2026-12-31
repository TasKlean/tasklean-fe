import { describe, expect, it } from "vitest";
import { HALF_HOURS, isHalfHour } from "@/lib/time/half-hours/half-hours";

describe("HALF_HOURS", () => {
  it("covers the whole day on the half hour", () => {
    expect(HALF_HOURS).toHaveLength(48);
    expect(HALF_HOURS[0]).toBe("00:00");
    expect(HALF_HOURS[1]).toBe("00:30");
    expect(HALF_HOURS.at(-1)).toBe("23:30");
  });

  it("pads the hour, which is what the backend parses", () => {
    expect(HALF_HOURS[2]).toBe("01:00");
    expect(HALF_HOURS[19]).toBe("09:30");
  });
});

describe("isHalfHour", () => {
  it("takes a time the picker offers", () => {
    expect(isHalfHour("22:00")).toBe(true);
    expect(isHalfHour("07:30")).toBe(true);
  });

  it("refuses one off the grid, which is the whole point of the grid", () => {
    expect(isHalfHour("15:07")).toBe(false);
    expect(isHalfHour("24:00")).toBe(false);
    expect(isHalfHour("7:30")).toBe(false);
  });

  it("refuses anything that is not a string", () => {
    expect(isHalfHour(undefined)).toBe(false);
    expect(isHalfHour(null)).toBe(false);
    expect(isHalfHour(1330)).toBe(false);
  });
});

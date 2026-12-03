import { describe, expect, it } from "vitest";
import { ApiError } from "@/lib/api/errors";
import { isDeviceGone } from "@/lib/devices/refusals/refusals";

describe("isDeviceGone", () => {
  it("reads a 404 as a device that has already been removed", () => {
    expect(isDeviceGone(new ApiError(404, "Device not found"))).toBe(true);
  });

  it.each([401, 403, 409, 500])("leaves %i to be reported", (status) => {
    expect(isDeviceGone(new ApiError(status, "no"))).toBe(false);
  });

  it("leaves something that is not a refusal at all", () => {
    expect(isDeviceGone(new Error("Device not found"))).toBe(false);
  });
});

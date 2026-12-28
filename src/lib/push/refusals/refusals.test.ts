import { describe, expect, it } from "vitest";
import { ApiError } from "@/lib/api/errors";
import { pushRefusalMessage } from "@/lib/push/refusals/refusals";

describe("pushRefusalMessage", () => {
  it("explains a 404 as this browser no longer being a device", () => {
    expect(pushRefusalMessage(new ApiError(404, "Not found"))).toContain("Sign in again");
  });

  it("leaves every other refusal to the generic line", () => {
    expect(pushRefusalMessage(new ApiError(403, "Nope"))).toBeNull();
    expect(pushRefusalMessage(new ApiError(500, "Boom"))).toBeNull();
    expect(pushRefusalMessage(new Error("off"))).toBeNull();
  });
});

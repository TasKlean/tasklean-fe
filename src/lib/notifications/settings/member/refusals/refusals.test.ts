import { describe, expect, it } from "vitest";
import { ApiError } from "@/lib/api/errors";
import { memberSettingsRefusal } from "@/lib/notifications/settings/member/refusals/refusals";

describe("memberSettingsRefusal", () => {
  it("reads a 404 as the membership having ended", () => {
    expect(memberSettingsRefusal(new ApiError(404, "Not found"))).toMatch(/no longer a member/i);
  });

  it("stands aside for a status it has no line for", () => {
    expect(memberSettingsRefusal(new ApiError(409, "Nope"))).toBeNull();
  });

  it("stands aside for anything that is not an ApiError", () => {
    expect(memberSettingsRefusal(new Error("boom"))).toBeNull();
  });
});

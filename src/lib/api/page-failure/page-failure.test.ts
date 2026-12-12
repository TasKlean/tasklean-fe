import { describe, expect, it } from "vitest";
import { ApiError } from "@/lib/api/errors";
import { pageFailureMessage } from "@/lib/api/page-failure/page-failure";

describe("pageFailureMessage", () => {
  it("names what the list holds, so one line serves every paged list", () => {
    const refused = new ApiError(400, "The page cursor is not valid", null, "PAGE_CURSOR_INVALID");

    expect(pageFailureMessage(refused, "activity")).toBe(
      "We could not load more activity. Reload the page to start again.",
    );
    expect(pageFailureMessage(refused, "rounds")).toBe(
      "We could not load more rounds. Reload the page to start again.",
    );
  });

  it("leaves every other failure to the line a press already shows", () => {
    expect(pageFailureMessage(new ApiError(500, "Server fell over"), "activity")).toBe(
      "Server fell over",
    );
  });

  it("reads the code rather than the status, a 400 being nothing on its own", () => {
    expect(pageFailureMessage(new ApiError(400, "Something else was wrong"), "rounds")).toBe(
      "Something else was wrong",
    );
  });
});

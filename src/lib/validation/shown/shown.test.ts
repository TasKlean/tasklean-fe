import { describe, expect, it } from "vitest";
import { shownError } from "@/lib/validation/shown/shown";

describe("shownError", () => {
  it("leads with the client's complaint while it is visible", () => {
    expect(shownError(true, "Enter a name", "Name is taken")).toBe("Enter a name");
  });

  it("keeps the backend's refusal of a well-formed value", () => {
    expect(shownError(true, undefined, "Name is taken")).toBe("Name is taken");
  });

  it("says nothing of a field nobody has reached yet", () => {
    expect(shownError(false, "Enter a name", undefined)).toBeUndefined();
  });

  it("still reports a refusal before the field is due its own complaint", () => {
    expect(shownError(false, "Enter a name", "Name is taken")).toBe("Name is taken");
  });
});

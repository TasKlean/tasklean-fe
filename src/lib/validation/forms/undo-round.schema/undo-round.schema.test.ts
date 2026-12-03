import { describe, expect, it } from "vitest";
import { parseUndoRound } from "@/lib/validation/forms/undo-round.schema/undo-round.schema";

describe("parseUndoRound", () => {
  it("accepts the group and the round", () => {
    const parsed = parseUndoRound({ groupUid: "g1", roundUid: "c7" });

    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      expect(parsed.values).toEqual({ groupUid: "g1", roundUid: "c7" });
    }
  });

  it("refuses a press naming no round", () => {
    const parsed = parseUndoRound({ groupUid: "g1", roundUid: "" });

    expect(parsed.ok).toBe(false);
    if (!parsed.ok) {
      expect(parsed.errors.roundUid).toBe("Pick a round.");
    }
  });

  it("refuses a round uid too long to be one", () => {
    const parsed = parseUndoRound({ groupUid: "g1", roundUid: "c".repeat(65) });

    expect(parsed.ok).toBe(false);
  });
});

import { describe, expect, it } from "vitest";
import { roundLabel } from "@/components/app/group/board/task-panel/task-view/history/history-row.helpers";

const ZONE = "Europe/Ljubljana";

const SAID = "Today, 09:00";

describe("roundLabel", () => {
  it("spells out everything the row draws as digits, pills and marks", () => {
    const name = roundLabel(
      {
        outcome: "DONE",
        minutes: 30,
        attributedTo: { name: "Dan", lastName: "Novak" },
        completionNote: "Took a while",
        completionPhotoUid: "up-1",
      },
      SAID,
      new Date("2020-03-14T10:00:00Z"),
      ZONE,
    );

    expect(name).toBe(
      "Done, for 14 Mar, Today, 09:00, 30 min, Dan Novak, with a note, with a photo",
    );
  });

  it("leaves out what the round does not carry", () => {
    expect(roundLabel({ outcome: "SKIPPED" }, SAID, null, ZONE)).toBe("Skipped, Today, 09:00");
  });
});

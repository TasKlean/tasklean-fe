import { describe, expect, it } from "vitest";
import {
  metricLabel,
  roundsLabel,
  roundsTrend,
  shareTable,
  shareTitles,
  shortName,
  titleFor,
  workDetail,
  workedLabel,
} from "@/lib/stats/share/share";
import type { MemberShare, TaskStats } from "@/lib/stats/stats.types";

function member(
  uid: string,
  name: string,
  minutes: number,
  roundsDone: number,
  former = false,
): MemberShare {
  return { member: { memberUid: uid, name, lastName: "Novak" }, minutes, roundsDone, former };
}

function stats(members: MemberShare[]): TaskStats {
  return {
    members,
    totalMinutes: members.reduce((sum, row) => sum + row.minutes, 0),
    totalRounds: members.reduce((sum, row) => sum + row.roundsDone, 0),
  };
}

describe("workedLabel", () => {
  it("says hours and minutes, padded so a column lines up", () => {
    expect(workedLabel(185)).toBe("3h 05m");
  });

  it("says the hour alone where it is exact", () => {
    expect(workedLabel(120)).toBe("2h");
  });

  it("says minutes under the hour", () => {
    expect(workedLabel(45)).toBe("45m");
  });

  it("says nothing done as zero rather than as not set", () => {
    expect(workedLabel(0)).toBe("0m");
  });
});

describe("roundsLabel", () => {
  it("counts one round in the singular", () => {
    expect(roundsLabel(1)).toBe("1 round");
    expect(roundsLabel(9)).toBe("9 rounds");
  });
});

describe("workDetail", () => {
  it("says the rounds and the time they took", () => {
    expect(workDetail(member("m1", "Ana", 185, 9))).toBe("9 rounds, 3h 05m");
  });

  it("says a round with no minutes behind it rather than reading as zero", () => {
    expect(workDetail(member("m1", "Ana", 0, 9))).toBe("9 rounds, no time recorded");
  });

  it("says nothing was done at all", () => {
    expect(workDetail(member("m1", "Ana", 0, 0))).toBe("Nothing yet");
  });
});

describe("shareTable", () => {
  it("places the rows in the order the backend answered", () => {
    const table = shareTable(
      stats([member("m1", "Ana", 185, 9), member("m2", "Mark", 136, 8)]),
      "minutes",
    );

    expect(table.rows.map((row) => row.rank)).toEqual([1, 2]);
    expect(table.rows[0].share.member?.memberUid).toBe("m1");
  });

  it("gives equal minutes equal places and skips the one after", () => {
    const table = shareTable(
      stats([
        member("m1", "Ana", 100, 4),
        member("m2", "Mark", 100, 3),
        member("m3", "Jan", 20, 1),
      ]),
      "minutes",
    );

    expect(table.rows.map((row) => row.rank)).toEqual([1, 1, 3]);
    expect(table.rows.map((row) => row.tied)).toEqual([false, true, false]);
  });

  it("works out each share of the window's whole total", () => {
    const table = shareTable(
      stats([member("m1", "Ana", 75, 3), member("m2", "Mark", 25, 1)]),
      "minutes",
    );

    expect(table.rows.map((row) => row.percent)).toEqual([75, 25]);
  });

  it("reads a window nobody worked as nobody holding any share", () => {
    const table = shareTable(
      stats([member("m1", "Ana", 0, 0), member("m2", "Mark", 0, 0)]),
      "minutes",
    );

    expect(table.rows.map((row) => row.percent)).toEqual([0, 0]);
    expect(table.fairPercent).toBe(50);
  });

  it("counts the fair share over the members who are still here", () => {
    const table = shareTable(
      stats([
        member("m1", "Ana", 100, 4),
        member("m2", "Mark", 50, 2),
        member("m3", "Tim", 30, 1, true),
      ]),
      "minutes",
    );

    expect(table.fairPercent).toBe(50);
  });

  it("ranks by rounds where that is what was asked for", () => {
    const table = shareTable(
      stats([member("m1", "Ana", 185, 3), member("m2", "Mark", 136, 9)]),
      "rounds",
    );

    expect(table.rows.map((row) => row.share.member?.memberUid)).toEqual(["m2", "m1"]);
    expect(table.rows.map((row) => row.rank)).toEqual([1, 2]);
  });

  it("reads each share off the total of the figure asked for", () => {
    const table = shareTable(
      stats([member("m1", "Ana", 10, 3), member("m2", "Mark", 90, 1)]),
      "rounds",
    );

    expect(table.rows.map((row) => row.percent)).toEqual([75, 25]);
  });

  it("keeps the backend's own order inside a tie on rounds", () => {
    const table = shareTable(
      stats([member("m1", "Ana", 185, 4), member("m2", "Mark", 136, 4)]),
      "rounds",
    );

    expect(table.rows.map((row) => row.share.member?.memberUid)).toEqual(["m1", "m2"]);
    expect(table.rows.map((row) => row.rank)).toEqual([1, 1]);
  });

  it("leaves the people who have left out of the places and lists them apart", () => {
    const table = shareTable(
      stats([
        member("m1", "Ana", 100, 4),
        member("m3", "Tim", 300, 12, true),
        member("m2", "Mark", 50, 2),
        member("m4", "Eva", 20, 1, true),
      ]),
      "minutes",
    );

    expect(table.rows.map((row) => row.share.member?.memberUid)).toEqual(["m1", "m2"]);
    expect(table.rows.map((row) => row.rank)).toEqual([1, 2]);
    expect(table.former.map((share) => share.member?.memberUid)).toEqual(["m3", "m4"]);
  });

  it("orders the people who have left by the figure asked for", () => {
    const table = shareTable(
      stats([member("m1", "Tim", 300, 1, true), member("m2", "Eva", 20, 9, true)]),
      "rounds",
    );

    expect(table.former.map((share) => share.member?.memberUid)).toEqual(["m2", "m1"]);
  });

  it("names no fair share where every row has left", () => {
    expect(shareTable(stats([member("m1", "Tim", 30, 1, true)]), "minutes").fairPercent).toBe(0);
  });
});

describe("metricLabel", () => {
  it("words whichever figure the rankings are read by", () => {
    const share = member("m1", "Ana", 185, 9);

    expect(metricLabel(share, "minutes")).toBe("3h 05m");
    expect(metricLabel(share, "rounds")).toBe("9 rounds");
  });
});

describe("shortName", () => {
  it("takes the first name, for a step with no room for two", () => {
    expect(shortName(member("m1", "Ana", 10, 1))).toBe("Ana");
  });

  it("falls back to the whole name where there is no first name", () => {
    const share: MemberShare = {
      member: { memberUid: "m1", lastName: "Novak" },
      minutes: 10,
      roundsDone: 1,
      former: false,
    };

    expect(shortName(share)).toBe("Novak");
  });

  it("stands a name in for a membership the roster could not resolve", () => {
    expect(shortName({ minutes: 10, roundsDone: 1, former: false })).toBe("Somebody");
  });
});

describe("shareTitles", () => {
  const window = stats([
    member("m1", "Ana", 185, 9),
    member("m2", "Mark", 136, 8),
    member("m3", "Jan", 28, 2),
    member("m4", "Eva", 0, 0),
  ]);

  function titled(kind: string, from = shareTitles(window)) {
    return from.find((title) => title.kind === kind);
  }

  it("names who put in the most minutes, with the figure behind it", () => {
    expect(titled("minutes")).toMatchObject({ name: "Ana Novak", detail: "3h 05m" });
  });

  it("names who did the most rounds", () => {
    expect(titled("rounds")).toMatchObject({ name: "Ana Novak", detail: "9 rounds" });
  });

  it("names the longest and the shortest round, by their own averages", () => {
    expect(titled("marathon")).toMatchObject({ name: "Ana Novak", detail: "21 min a round" });
    expect(titled("quick")).toMatchObject({ name: "Jan Novak", detail: "14 min a round" });
  });

  it("gives no average title to a single round, which averages nothing", () => {
    const titles = shareTitles(stats([member("m1", "Ana", 90, 1)]));

    expect(titled("marathon", titles)).toBeUndefined();
    expect(titled("quick", titles)).toBeUndefined();
  });

  it("withholds Quick draw where one person would hold both", () => {
    const titles = shareTitles(stats([member("m1", "Ana", 90, 3), member("m2", "Eva", 0, 0)]));

    expect(titled("marathon", titles)).toBeDefined();
    expect(titled("quick", titles)).toBeUndefined();
  });

  it("names nobody at all for a window nobody worked", () => {
    expect(shareTitles(stats([member("m1", "Ana", 0, 0)]))).toEqual([]);
  });

  it("names whoever rose the most on the window before", () => {
    const before = stats([member("m1", "Ana", 180, 9), member("m2", "Mark", 20, 1)]);
    const titles = shareTitles(window, before);

    expect(titled("climber", titles)).toMatchObject({ name: "Mark Novak", detail: "up 1h 56m" });
  });

  it("names no climber where nobody rose", () => {
    const before = stats([member("m1", "Ana", 300, 12), member("m2", "Mark", 300, 12)]);
    const titles = shareTitles(stats([member("m1", "Ana", 100, 4)]), before);

    expect(titled("climber", titles)).toBeUndefined();
  });

  it("names no climber where there is no earlier window", () => {
    expect(titled("climber")).toBeUndefined();
  });

  it("carries the membership that earned it, so a row can wear it", () => {
    expect(titled("minutes")?.memberUid).toBe("m1");
  });
});

describe("titleFor", () => {
  const titles = shareTitles(stats([member("m1", "Ana", 185, 9), member("m2", "Mark", 20, 2)]));

  it("finds the first title a member earned, which is the one a row shows", () => {
    expect(titleFor(titles, "m1")?.kind).toBe("minutes");
  });

  it("finds nothing for a member who earned none", () => {
    expect(titleFor(titles, "m9")).toBeNull();
  });

  it("finds nothing for a membership nothing could name", () => {
    expect(titleFor(titles, undefined)).toBeNull();
  });
});

describe("roundsTrend", () => {
  it("says how many more", () => {
    expect(roundsTrend(23, 21, "last week")).toEqual({
      text: "2 more rounds than last week",
      direction: "up",
    });
  });

  it("says how many fewer", () => {
    expect(roundsTrend(20, 23, "last week")).toEqual({
      text: "3 fewer rounds than last week",
      direction: "down",
    });
  });

  it("says a standstill outright", () => {
    expect(roundsTrend(5, 5, "the week before")).toEqual({
      text: "The same as the week before",
      direction: "level",
    });
  });

  it("says nothing where there is no window to compare with", () => {
    expect(roundsTrend(5, 0)).toBeNull();
  });
});

import { describe, expect, it } from "vitest";

import {
  areaHasSections,
  type GroupArea,
  groupPath,
  openGroupArea,
} from "@/components/app/group/shell/group-nav/open-group-area";

const GROUP = "/app/groups/g1";

describe("openGroupArea", () => {
  it("reads the group's own path as its tasks", () => {
    expect(openGroupArea(GROUP, GROUP)).toBe("tasks");
  });

  it.each([
    ["stats", `${GROUP}/stats`],
    ["labels", `${GROUP}/labels`],
    ["overview", `${GROUP}/overview/members`],
    ["settings", `${GROUP}/settings/invite-code`],
  ])("names %s off the path", (area, pathname) => {
    expect(openGroupArea(GROUP, pathname)).toBe(area);
  });

  it("does not read another group's path as this one's area", () => {
    expect(openGroupArea(GROUP, "/app/groups/g2/stats")).toBe("tasks");
  });
});

describe("areaHasSections", () => {
  it.each<GroupArea>(["overview", "settings"])("is true for %s", (area) => {
    expect(areaHasSections(area)).toBe(true);
  });

  it.each<GroupArea>(["tasks", "stats", "labels"])("is false for %s", (area) => {
    expect(areaHasSections(area)).toBe(false);
  });
});

describe("groupPath", () => {
  it("builds the path every area hangs off", () => {
    expect(groupPath("g1")).toBe(GROUP);
  });
});

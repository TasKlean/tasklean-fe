import { describe, expect, it } from "vitest";
import { GROUP_EVENTS } from "@/lib/notifications/catalog/catalog";
import { entityName, eventName } from "@/lib/notifications/names/names";
import { humanise } from "@/lib/text/humanise/humanise";

describe("eventName", () => {
  it("names every configurable event rather than falling back for any of them", () => {
    const fellBack = GROUP_EVENTS.filter((event) => eventName(event) === humanise(event));

    expect(fellBack).toEqual([]);
  });

  it("words an event it has no name for rather than drawing a blank", () => {
    expect(eventName("TASK_SOMETHING_NEW")).toBe("Task something new");
  });

  it("reads short, since the section heading carries the noun", () => {
    expect(eventName("TASK_ASSIGNED")).toBe("Assigned");
  });
});

describe("entityName", () => {
  it("names the four sections", () => {
    expect(["TASK", "TASK_COMPLETION", "GROUP", "GROUP_MEMBER"].map(entityName)).toEqual([
      "Tasks",
      "Rounds",
      "Group",
      "Members",
    ]);
  });

  it("words a section it has no name for", () => {
    expect(entityName("TASK_LABEL")).toBe("Task label");
  });
});

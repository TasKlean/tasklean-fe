import { describe, expect, it } from "vitest";
import {
  echoEditGroup,
  parseEditGroup,
  validateEditGroup,
} from "@/lib/validation/forms/edit-group.schema/edit-group.schema";

describe("parseEditGroup", () => {
  it("trims every field, so nothing is stored with pasted whitespace around it", () => {
    expect(
      parseEditGroup({
        name: "  Flat 12 ",
        description: " Upstairs  ",
        photoUid: " up-1 ",
        timeZone: "Europe/Ljubljana",
      }),
    ).toEqual({
      ok: true,
      values: {
        name: "Flat 12",
        description: "Upstairs",
        photoUid: "up-1",
        timeZone: "Europe/Ljubljana",
        keepTaskTimes: true,
      },
    });
  });

  it("drops a blank picture rather than posting one, which the backend answers 400 for", () => {
    expect(parseEditGroup({ name: "Flat 12", photoUid: "", timeZone: "Europe/Ljubljana" })).toEqual(
      {
        ok: true,
        values: { name: "Flat 12", timeZone: "Europe/Ljubljana", keepTaskTimes: true },
      },
    );
    expect(
      parseEditGroup({ name: "Flat 12", photoUid: "   ", timeZone: "Europe/Ljubljana" }),
    ).toEqual({
      ok: true,
      values: { name: "Flat 12", timeZone: "Europe/Ljubljana", keepTaskTimes: true },
    });
  });

  it("takes a save with no picture at all, which is how one is removed", () => {
    expect(parseEditGroup({ name: "Flat 12", timeZone: "Europe/Ljubljana" })).toEqual({
      ok: true,
      values: { name: "Flat 12", timeZone: "Europe/Ljubljana", keepTaskTimes: true },
    });
  });

  it("refuses a zone no browser could resolve", () => {
    expect(parseEditGroup({ name: "Flat 12", timeZone: "Mars/Olympus" })).toEqual({
      ok: false,
      errors: { timeZone: "That time zone cannot be used." },
    });
  });

  it("asks for a name when the field holds only spaces", () => {
    expect(parseEditGroup({ name: "   ", timeZone: "Europe/Ljubljana" })).toEqual({
      ok: false,
      errors: { name: "Enter a name for the group." },
    });
  });

  it("refuses a uid too long to be one", () => {
    expect(
      parseEditGroup({ name: "Flat 12", photoUid: "u".repeat(65), timeZone: "Europe/Ljubljana" }),
    ).toEqual({
      ok: false,
      errors: { photoUid: "That picture cannot be used." },
    });
  });
});

describe("echoEditGroup", () => {
  it("echoes what was typed, and nothing that was not", () => {
    expect(echoEditGroup({ name: " Flat 12 ", photoUid: "up-1" })).toEqual({
      name: "Flat 12",
      description: "",
    });
  });
});

describe("validateEditGroup", () => {
  it("reports nothing for details the backend will take", () => {
    expect(validateEditGroup({ name: "Flat 12", description: "" })).toEqual({});
  });
});

describe("keepTaskTimes", () => {
  const base = { name: "Flat 12", timeZone: "Europe/Ljubljana" };

  it("reads an explicit no as no", () => {
    expect(parseEditGroup({ ...base, keepTaskTimes: "false" })).toMatchObject({
      ok: true,
      values: { keepTaskTimes: false },
    });
  });

  it("reads anything else as yes, the common change being a correction", () => {
    for (const sent of ["true", "on", undefined]) {
      expect(parseEditGroup({ ...base, keepTaskTimes: sent })).toMatchObject({
        ok: true,
        values: { keepTaskTimes: true },
      });
    }
  });
});

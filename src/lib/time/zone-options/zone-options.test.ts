import { describe, expect, it } from "vitest";
import { zoneRegions } from "@/lib/time/zone-options/zone-options";

const AT = new Date("2026-12-30T12:00:00Z");

function find(value: string) {
  return zoneRegions(AT)
    .flatMap((region) => region.options)
    .find((option) => option.value === value);
}

describe("zoneRegions", () => {
  it("offers every zone the browser knows, grouped by region", () => {
    const regions = zoneRegions(AT);
    const total = regions.reduce((count, region) => count + region.options.length, 0);

    expect(total).toBe(Intl.supportedValuesOf("timeZone").length);
    expect(regions.map((region) => region.region)).toContain("Europe");
  });

  it("offers only zones the backend's own validator would accept", () => {
    for (const option of zoneRegions(AT).flatMap((region) => region.options)) {
      expect(() => new Intl.DateTimeFormat("en", { timeZone: option.value })).not.toThrow();
    }
  });

  it("names a zone by its city and current offset", () => {
    expect(find("Europe/Ljubljana")?.label).toBe("Ljubljana (UTC+01:00)");
  });

  it("corrects a city the browser still calls by its old name", () => {
    expect(find("Europe/Kiev")?.label).toMatch(/^Kyiv \(/);
    expect(find("America/Godthab")?.label).toMatch(/^Nuuk \(/);
  });

  it("keeps the stored value as the name the browser gave, not the corrected one", () => {
    expect(find("Europe/Kiev")?.value).toBe("Europe/Kiev");
  });

  it("reads the offset at the instant it is given, so a label follows the clocks", () => {
    const summer = new Date("2026-07-15T12:00:00Z");
    const label = zoneRegions(summer)
      .flatMap((region) => region.options)
      .find((option) => option.value === "Europe/Ljubljana")?.label;

    expect(label).toBe("Ljubljana (UTC+02:00)");
  });

  it("sorts each region's rows by what a reader sees", () => {
    const europe = zoneRegions(AT).find((region) => region.region === "Europe");
    const labels = europe?.options.map((option) => option.label) ?? [];

    expect(labels).toEqual([...labels].sort((a, b) => a.localeCompare(b)));
  });
});

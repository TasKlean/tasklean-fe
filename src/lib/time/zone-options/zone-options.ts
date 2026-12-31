/**
 * Every time zone a group may be set to, grouped by region and labelled for a
 * reader rather than by its IANA path.
 *
 * Built from the browser's own canonical list, which is a subset of what the
 * backend accepts, so nothing offered here can be refused. The labels are
 * memoised per day because building all 418 costs some 80ms and an offset only
 * moves when the clocks do.
 */

import { ZONE_RENAMES } from "@/lib/time/zone-options/zone-renames";

export type ZoneOption = {
  value: string;
  label: string;
};

export type ZoneRegion = {
  region: string;
  options: ZoneOption[];
};

let cached: { day: string; regions: ZoneRegion[] } | null = null;

/**
 * Reads a zone's current offset as `UTC+01:00`.
 *
 * @param zone An IANA name.
 * @param at The instant to read it at, since an offset moves with the clocks.
 */
function offsetOf(zone: string, at: Date): string {
  const parts = new Intl.DateTimeFormat("en", {
    timeZone: zone,
    timeZoneName: "longOffset",
  }).format(at);

  return (/GMT[+-]\d{2}:\d{2}/.exec(parts)?.[0] ?? "GMT").replace("GMT", "UTC");
}

/**
 * Names the place a zone is for, with no offset beside it.
 *
 * The region is the group's heading, so it is dropped, and a stale canonical
 * name is corrected: the browser still calls Kyiv `Kiev`.
 */
export function zoneCity(zone: string): string {
  return ZONE_RENAMES[zone] ?? zone.split("/").slice(1).join(" / ").replaceAll("_", " ");
}

/**
 * Names a zone the way somebody looking for their own would recognise it.
 *
 * @param at The instant the offset is read at, which only moves when the
 * clocks do.
 */
export function zoneLabel(zone: string, at: Date): string {
  return `${zoneCity(zone)} (${offsetOf(zone, at)})`;
}

/**
 * Every zone, by region, each region's rows in alphabetical order.
 *
 * @param at The instant offsets are read at, passed in like every other
 * zone-aware call so a render and its hydration cannot disagree.
 * @returns The regions in alphabetical order, ready for one `optgroup` each.
 */
export function zoneRegions(at: Date): ZoneRegion[] {
  const day = at.toISOString().slice(0, 10);
  if (cached?.day === day) return cached.regions;

  const byRegion = new Map<string, ZoneOption[]>();

  for (const value of Intl.supportedValuesOf("timeZone")) {
    const region = value.split("/")[0];
    const rows = byRegion.get(region) ?? [];

    rows.push({ value, label: zoneLabel(value, at) });
    byRegion.set(region, rows);
  }

  const regions = [...byRegion.entries()]
    .map(([region, options]) => ({
      region,
      options: options.toSorted((a, b) => a.label.localeCompare(b.label)),
    }))
    .toSorted((a, b) => a.region.localeCompare(b.region));

  cached = { day, regions };

  return regions;
}

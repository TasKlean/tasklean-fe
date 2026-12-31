/**
 * The account's own clock. Both fields always post: a zone that follows the
 * device still carries one, the notification sender needing a real zone and the
 * flag being the only thing that says it was not chosen.
 */

import * as z from "zod/mini";
import { parseWith, type Parsed } from "@/lib/validation/parse/parse";
import { timeZoneRule, zonePinnedRule } from "@/lib/validation/rules/rules";

const INVALID_ZONE = "That time zone cannot be used.";

export const timeZoneSchema = z.object({
  timeZone: timeZoneRule(INVALID_ZONE),
  deviceFixed: zonePinnedRule,
});

export type TimeZoneFields = z.infer<typeof timeZoneSchema>;

/** Parses the account's clock on the way to the API. */
export function parseTimeZone(input: unknown): Parsed<TimeZoneFields> {
  return parseWith(timeZoneSchema, input);
}

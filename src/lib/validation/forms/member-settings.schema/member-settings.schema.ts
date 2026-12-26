/**
 * A group's notification screen: the membership it is for, every row it drew,
 * and the rows the reader kept. A switch that is off submits nothing, so the
 * silences are what the form drew less what it kept.
 */

import * as z from "zod/mini";
import { parseWith, type Parsed } from "@/lib/validation/parse/parse";
import { notificationEventRule, uidRule } from "@/lib/validation/rules/rules";

export const memberSettingsSchema = z.object({
  // An action never sees the route's params, so the membership rides along.
  memberUid: uidRule("We could not tell which membership this is."),
  event: z.array(notificationEventRule),
  // The rows the reader wants to hear about, which is what a ticked box posts.
  notify: z.array(notificationEventRule),
});

export type MemberSettingsFields = z.infer<typeof memberSettingsSchema>;

/** Parses the membership, the rows drawn and the rows kept. */
export function parseMemberSettings(input: unknown): Parsed<MemberSettingsFields> {
  return parseWith(memberSettingsSchema, input);
}

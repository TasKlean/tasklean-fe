/**
 * The notification settings form: every row it drew, the names ticked in each
 * column, and the quiet hours it is carrying across untouched. The three lists
 * are what a group of checkboxes submits, so the form says what should be on
 * rather than what changed.
 */

import * as z from "zod/mini";
import { parseWith, type Parsed } from "@/lib/validation/parse/parse";
import { notificationEventRule, quietHourRule } from "@/lib/validation/rules/rules";

export const notificationSettingsSchema = z.object({
  // Carried as its own field because a row that is off in both columns is in
  // neither list, and a body leaving it out would turn it back on.
  event: z.array(notificationEventRule),
  email: z.array(notificationEventRule),
  push: z.array(notificationEventRule),
  quietHoursStart: quietHourRule,
  quietHoursEnd: quietHourRule,
  // Which press was used. Absent where the browser submitted the form itself,
  // which is a save.
  intent: z.optional(z.enum(["save", "reset"])),
});

export type NotificationSettingsFields = z.infer<typeof notificationSettingsSchema>;

/** Parses the rows, the two ticked lists and the hours a save carries. */
export function parseNotificationSettings(input: unknown): Parsed<NotificationSettingsFields> {
  return parseWith(notificationSettingsSchema, input);
}

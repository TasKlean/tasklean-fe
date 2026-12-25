/**
 * Which page of the bell's list a press asked for. A cursor is the backend's
 * own string handed back, and the filter rides with it, so both arrive from the
 * browser and both are checked here.
 */

import * as z from "zod/mini";
import { parseWith, type Parsed } from "@/lib/validation/parse/parse";
import { cursorRule, flagRule } from "@/lib/validation/rules/rules";

export const notificationPageSchema = z.object({
  cursor: cursorRule,
  // A cursor is a position in one narrowed list, so a page asked for without
  // the filter it was issued under would resume in the other one.
  unreadOnly: flagRule,
});

export type NotificationPageFields = z.infer<typeof notificationPageSchema>;

/** Parses the page of the caller's notifications a press asked for. */
export function parseNotificationPage(input: unknown): Parsed<NotificationPageFields> {
  return parseWith(notificationPageSchema, input);
}

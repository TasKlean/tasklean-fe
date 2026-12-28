/**
 * The address a browser hands us for push, on its way to the backend.
 *
 * Bounded here rather than trusted: the values come from the browser's own
 * `PushSubscription`, but they reach a Server Action as plain strings like
 * anything else a client sends.
 */

import * as z from "zod/mini";
import { parseWith, type Parsed } from "@/lib/validation/parse/parse";
import { PUSH_ENDPOINT_MAX_LENGTH, PUSH_KEY_MAX_LENGTH } from "@/lib/validation/rules/rules";

const REFUSED = "That push address could not be read.";

const keyRule = z
  .string({ error: REFUSED })
  .check(z.trim(), z.minLength(1, REFUSED), z.maxLength(PUSH_KEY_MAX_LENGTH, REFUSED));

export const pushSubscriptionSchema = z.object({
  endpoint: z
    .string({ error: REFUSED })
    .check(z.trim(), z.minLength(1, REFUSED), z.maxLength(PUSH_ENDPOINT_MAX_LENGTH, REFUSED)),
  p256dh: keyRule,
  auth: keyRule,
});

export type PushSubscriptionFields = z.infer<typeof pushSubscriptionSchema>;

/** Parses the subscription a browser is asking us to store. */
export function parsePushSubscription(input: unknown): Parsed<PushSubscriptionFields> {
  return parseWith(pushSubscriptionSchema, input);
}

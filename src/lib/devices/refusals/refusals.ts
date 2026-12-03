/**
 * The one refusal a device press has to tell apart. The three single-device
 * routes are scoped to the caller's own active rows, so an unknown uid, one
 * belonging to somebody else and one already removed all answer 404 alike.
 */

import { isApiError } from "@/lib/api/errors";

/**
 * Reports whether a press was refused because the device is already gone.
 *
 * @returns True for a 404, which leaves nothing to report: the row it was
 * pressed on goes away with the list the action then refreshes.
 */
export function isDeviceGone(error: unknown): boolean {
  return isApiError(error) && error.status === 404;
}

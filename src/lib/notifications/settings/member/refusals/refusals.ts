/**
 * What a save of a group's notification settings can be refused for. The
 * endpoint answers for the caller's own membership alone, so a 404 is that
 * membership having ended rather than a group that is gone.
 */

import { isApiError } from "@/lib/api/errors";

// The endpoint scopes its lookup to the caller's own active memberships, so an
// unknown uid and one that has ended arrive alike.
const GONE = "You are no longer a member of this group.";

/**
 * Reads the refusals this save has lines of its own for.
 *
 * @returns The line to show, or null where the caller should fall back to the
 * generic one.
 */
export function memberSettingsRefusal(error: unknown): string | null {
  if (!isApiError(error)) return null;

  return error.status === 404 ? GONE : null;
}

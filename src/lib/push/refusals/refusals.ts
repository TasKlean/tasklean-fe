/**
 * What a push press can be refused with. The two subscription routes are
 * scoped to the caller's own active devices, so a 404 is this browser no
 * longer being one of them rather than anything about push.
 */

import { isApiError } from "@/lib/api/errors";

const GONE = "This browser is no longer one of your devices. Sign in again to turn push on.";

/**
 * Words a refused push press, where the refusal is one we can explain.
 *
 * @returns The line, or null for anything else, which the caller then phrases
 * through `actionFailureMessage` like every other throw.
 */
export function pushRefusalMessage(error: unknown): string | null {
  return isApiError(error) && error.status === 404 ? GONE : null;
}

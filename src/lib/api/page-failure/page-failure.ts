/**
 * What a Load more press answers with when it cannot answer with a page. Every
 * keyset-paged list reads it, so the line a refused cursor shows is written
 * once and only the thing being paged differs.
 */

import { actionFailureMessage } from "@/lib/api/action-failure/action-failure";
import { isApiError } from "@/lib/api/errors";

// Read here alone, so it stays here rather than in api/error-codes.
const PAGE_CURSOR_INVALID = "PAGE_CURSOR_INVALID";

/**
 * Turns a failed page read into the line above the button.
 *
 * @param error Whatever the read threw.
 * @param what What the list holds, named in the line.
 * @returns The line. A refused cursor is never retried from the first page: a
 * silent restart would re-show rows the reader already has while losing where
 * they were, so they are told to reload instead.
 */
export function pageFailureMessage(error: unknown, what: string): string {
  if (isApiError(error) && error.code === PAGE_CURSOR_INVALID) {
    return `We could not load more ${what}. Reload the page to start again.`;
  }

  return actionFailureMessage(error);
}

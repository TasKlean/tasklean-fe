/**
 * Reading one window of a group's share, and the window before it wherever the
 * trend has one to measure against.
 *
 * Both windows are read together: neither answers anything about the other, so
 * serially the trend would add a round trip to what the reader waits for. The
 * trend is also the first thing given up, since a page about this week must not
 * fail over last week.
 */

import { redirect } from "next/navigation";
import { isApiError } from "@/lib/api/errors";
import { isSessionExpiredError } from "@/lib/api/server/server";
import { GROUP_UNAVAILABLE_PATH, isGroupUnavailable } from "@/lib/groups/unavailable/unavailable";
import { getTaskStats } from "@/lib/stats/stats";
import type { TaskStats } from "@/lib/stats/stats.types";
import { previousWindow, statsQuery, statsWindow } from "@/lib/stats/window/window";
import type { StatsFilter, StatsWindow } from "@/lib/stats/window/window.types";

/** One window of the share, and why it is not there. */
export type ShareView = {
  stats: TaskStats;
  // The days the filter came to, which the page names on the pill above the
  // track and would otherwise have to work out a second time.
  shown: StatsWindow;
  // The window before this one, for the trend. Null where the filter has no
  // predecessor worth the words, and where that read alone failed.
  previous: TaskStats | null;
  // The line shown in the page's place, null where it loaded.
  failure: string | null;
};

const EMPTY_STATS: TaskStats = { totalMinutes: 0, totalRounds: 0, members: [] };

/**
 * Reads the window before this one, keeping its failure to itself.
 *
 * @throws A redirect for a dead session or a group that is not the reader's,
 * and anything that is not an `ApiError`: neither is this read's problem.
 */
async function trendStats(groupUid: string, query: ReturnType<typeof statsQuery>) {
  try {
    return await getTaskStats(groupUid, query);
  } catch (error) {
    if (isSessionExpiredError(error)) redirect("/login");
    if (isGroupUnavailable(error)) redirect(GROUP_UNAVAILABLE_PATH);

    if (!isApiError(error)) throw error;
    return null;
  }
}

/**
 * Reads the share the URL asks for.
 *
 * @param now What counts as today, passed down so the window, its label and
 * the trend all agree.
 * @param timeZone The reader's zone, which is what turns the window's calendar
 * days into the instants the endpoint takes.
 * @returns The rows, the window before where there is one, and the backend's
 * own line where the share itself would not load.
 */
export async function loadShare(
  groupUid: string,
  filter: StatsFilter,
  now: Date,
  timeZone: string,
): Promise<ShareView> {
  const shown = statsWindow(filter, now, timeZone);
  const before = previousWindow(filter, now, timeZone);

  try {
    const [stats, previous] = await Promise.all([
      getTaskStats(groupUid, statsQuery(shown, timeZone)),
      before ? trendStats(groupUid, statsQuery(before, timeZone)) : null,
    ]);

    return { stats, previous, shown, failure: null };
  } catch (error) {
    if (isSessionExpiredError(error)) redirect("/login");
    if (isGroupUnavailable(error)) redirect(GROUP_UNAVAILABLE_PATH);

    if (!isApiError(error)) throw error;

    return { stats: EMPTY_STATS, previous: null, shown, failure: error.message };
  }
}

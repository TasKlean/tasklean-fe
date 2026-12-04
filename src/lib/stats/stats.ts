/**
 * Who did how much of a household's work over a window: the share. One read
 * answers with every active member, a former one who did something in the
 * window, and the totals, so a percentage needs no second call.
 *
 * Only `DONE` rounds count, and they count against the day they were recorded
 * rather than the round they were for.
 */

import "server-only";

import { serverApi } from "@/lib/api/server/server";
import type { TaskStats, TaskStatsQuery, TaskStatsResponse } from "@/lib/stats/stats.types";

/**
 * Reads one window of a group's share.
 *
 * @param uid The group, as the URL addresses it.
 * @param query The window. Sending neither end asks for the current **UTC**
 * week, which is not the reader's, so every caller states its own.
 * @returns The rows and the totals, with absent fields read as nothing done
 * rather than as a broken contract: no field in the envelope is required.
 * @throws SessionExpiredError when the session is gone, ApiError otherwise,
 * including 403 for a group that is not the caller's and 400 carrying no code
 * for a window that ends before it starts.
 */
export async function getTaskStats(uid: string, query: TaskStatsQuery = {}): Promise<TaskStats> {
  const stats = await serverApi<TaskStatsResponse>(
    `/api/groups/${encodeURIComponent(uid)}/task-stats`,
    { query: { dateFrom: query.dateFrom, dateTo: query.dateTo } },
  );

  return {
    totalMinutes: stats.totalMinutes ?? 0,
    totalRounds: stats.totalRounds ?? 0,
    members: (stats.members ?? []).map((row) => ({
      member: row.member,
      minutes: row.minutes ?? 0,
      roundsDone: row.roundsDone ?? 0,
      former: row.former ?? false,
    })),
  };
}

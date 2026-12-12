/**
 * Recording a round of a task, reading what was recorded, and taking the
 * newest one back. The rules behind each are the backend's: an unassigned task
 * is claimed by whoever records it, a round that is not due yet is refused, so
 * is a second one, and only the newest may be undone.
 */

import "server-only";

import { serverApi } from "@/lib/api/server/server";
import type {
  CompleteTaskRequest,
  RoundPage,
  SkipRoundRequest,
  TaskCompletion,
  TaskHistoryPageResponse,
} from "@/lib/tasks/completions/completions.types";

// Five rounds a page: a task's history is read inside the panel's own scroll,
// under the facts, where a longer first page buries the press that asks for
// more. The backend would default to twenty.
export const ROUND_PAGE_SIZE = 5;

/**
 * Marks a task done.
 *
 * @param uid The task's own uid, not its group's.
 * @param fields What the round took, which may be nothing at all: the simple
 * press sends an empty body.
 */
export async function completeTask(
  uid: string,
  fields: CompleteTaskRequest = {},
): Promise<TaskCompletion> {
  return serverApi<TaskCompletion>(`/api/tasks/${encodeURIComponent(uid)}/complete`, {
    method: "POST",
    body: fields,
  });
}

/**
 * Records a round as skipped: it came round and nobody did it.
 *
 * @param uid The task's own uid, not its group's.
 * @param fields The reason, which is optional. A skip carries nothing else:
 * no minutes, and no photo even where the task demands one to be marked done.
 */
export async function skipRound(
  uid: string,
  fields: SkipRoundRequest = {},
): Promise<TaskCompletion> {
  return serverApi<TaskCompletion>(`/api/tasks/${encodeURIComponent(uid)}/skip`, {
    method: "POST",
    body: fields,
  });
}

/**
 * Reads one page of a task's recorded rounds, newest first.
 *
 * @param uid The task's own uid.
 * @param cursor What the last page handed back, or nothing for the first.
 * @throws SessionExpiredError when the session is gone, ApiError otherwise,
 * including 400 carrying `PAGE_CURSOR_INVALID` for a cursor we did not issue.
 */
export async function getTaskHistory(uid: string, cursor?: string): Promise<RoundPage> {
  const page = await serverApi<TaskHistoryPageResponse>(
    `/api/tasks/${encodeURIComponent(uid)}/completions`,
    { query: { cursor, limit: ROUND_PAGE_SIZE } },
  );

  return {
    rounds: page.items ?? [],
    nextCursor: page.nextCursor ?? null,
    total: page.total ?? 0,
  };
}

/**
 * Takes one recorded round back, putting the task's schedule where it was.
 *
 * @param uid The round's own uid. Only the newest may go, and none at all on
 * an archived task, which the backend judges in that order.
 * @returns The round as it was, carrying the task's state after the undo.
 */
export async function undoRound(uid: string): Promise<TaskCompletion> {
  return serverApi<TaskCompletion>(`/api/task-completions/${encodeURIComponent(uid)}`, {
    method: "DELETE",
  });
}

/**
 * Reads one recorded round.
 *
 * @param uid The round's own uid, not the task's.
 */
export async function getCompletion(uid: string): Promise<TaskCompletion> {
  return serverApi<TaskCompletion>(`/api/task-completions/${encodeURIComponent(uid)}`);
}

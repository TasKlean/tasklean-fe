/**
 * A household's task categories. The list is scoped by the path rather than by
 * a `?groupId=`, while the three writes address one category by its own uid and
 * carry no group at all.
 */

import "server-only";

import { serverApi } from "@/lib/api/server/server";
import type {
  Category,
  CategoryCreateRequest,
  CategoryUpdateRequest,
} from "@/lib/labels/categories/categories.types";
import type { LabelStatus } from "@/lib/labels/status/status";

const CATEGORIES_PATH = "/api/categories";

/** Builds the path to one category. */
function categoryPath(uid: string): string {
  return `${CATEGORIES_PATH}/${encodeURIComponent(uid)}`;
}

/**
 * Lists a household's categories, in name order.
 *
 * @param groupUid The household, which scopes the path.
 * @param status Which of them to answer with, for the trail's pickers alone: a
 * screen that files tasks under one offers only the live ones, so it passes
 * nothing and the endpoint reads that as `ACTIVE`.
 * @returns The categories, each saying whether it is still live.
 * @throws SessionExpiredError when the session is gone. ApiError otherwise,
 * where 403 means the group is not the caller's or does not exist alike.
 */
export async function getCategories(groupUid: string, status?: LabelStatus): Promise<Category[]> {
  const categories = await serverApi<Category[]>(
    `/api/groups/${encodeURIComponent(groupUid)}/categories`,
    { query: { status: status ?? null } },
  );

  return Array.isArray(categories) ? categories : [];
}

/**
 * Creates a category, or revives the deleted one already holding the name.
 *
 * @returns The category, which keeps its original uid and colour when it was a
 * revival, with every task still filed under it.
 * @throws SessionExpiredError when the session is gone, ApiError otherwise. A
 * 409 is a live category already holding the name, and a 403 is a member: the
 * filing system is the household's, so adding to it is an admin's.
 */
export async function createCategory(fields: CategoryCreateRequest): Promise<Category> {
  return serverApi<Category>(CATEGORIES_PATH, { method: "POST", body: fields });
}

/**
 * Saves a category's name, colour and icon.
 *
 * @param fields Everything the category will then hold: the backend replaces
 * the lot, so an omitted colour takes it away.
 * @returns The category as the backend now holds it.
 * @throws SessionExpiredError when the session is gone, ApiError otherwise. A
 * 409 is a name another category holds, a deleted one included, since reviving
 * a name is something only a create does.
 */
export async function updateCategory(
  uid: string,
  fields: CategoryUpdateRequest,
): Promise<Category> {
  return serverApi<Category>(categoryPath(uid), { method: "PUT", body: fields });
}

/**
 * Soft-deletes a category nothing is filed under.
 *
 * @throws SessionExpiredError when the session is gone, ApiError otherwise. A
 * 409 is tasks still carrying it, which is refused rather than cleared, and its
 * message is the only place the count of them arrives.
 */
export async function deleteCategory(uid: string): Promise<void> {
  await serverApi<void>(categoryPath(uid), { method: "DELETE" });
}

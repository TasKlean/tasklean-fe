/**
 * Which of a group's areas a path is in. Three readers: the rail picks the band
 * that sits where Workspace does, the header's trail names the screen, and the
 * rail asks `areaHasSections` whether the group's card still earns its space.
 *
 * Stats and Labels are areas of their own even though the rail lists them in
 * the Workspace band beside Tasks, because the trail has to be able to name
 * them: folded into `tasks` they read as "Tasks" in the breadcrumb.
 */

export type GroupArea = "tasks" | "stats" | "labels" | "overview" | "settings";

/**
 * Names the area a path is inside.
 *
 * @param group The group's own path, which is the tasks.
 * @param pathname The path on screen.
 */
export function openGroupArea(group: string, pathname: string): GroupArea {
  if (pathname.startsWith(`${group}/settings`)) return "settings";
  if (pathname.startsWith(`${group}/overview`)) return "overview";
  if (pathname.startsWith(`${group}/stats`)) return "stats";
  if (pathname.startsWith(`${group}/labels`)) return "labels";

  return "tasks";
}

/**
 * Reports whether an area holds sections of its own.
 *
 * @returns True for the two that bring a menu, which is what the group's card
 * gives up its space in the rail to make room for. The three a group is for
 * bring none, so the card stays on all of them.
 */
export function areaHasSections(area: GroupArea): boolean {
  return area === "overview" || area === "settings";
}

/** Builds a group's own path, which every area hangs off. */
export function groupPath(uid: string): string {
  return `/app/groups/${uid}`;
}

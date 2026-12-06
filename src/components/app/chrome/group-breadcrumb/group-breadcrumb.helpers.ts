/**
 * The crumbs the header's trail shows, built from the path alone. Four at the
 * deepest: the list, the group, the area, and the section inside it. Only the
 * overview and the settings hold sections, so the three areas a group is for
 * stop at three crumbs.
 *
 * The section list comes from `navSections` rather than a table of its own, so
 * the trail cannot disagree with the rail about what a section is called or
 * whether it is built yet.
 */

import { KeyRound, Plus } from "lucide-react";
import { openGroupUid } from "@/components/app/chrome/group-switcher/open-group-uid";
import { navSections } from "@/components/app/group/shell/group-nav/nav-sections";
import {
  type GroupArea,
  areaHasSections,
  groupPath,
  openGroupArea,
} from "@/components/app/group/shell/group-nav/open-group-area";
import type {
  Crumb,
  CrumbItem,
} from "@/components/app/chrome/group-breadcrumb/group-breadcrumb.types";
import type { MyGroup } from "@/lib/groups/groups.types";
import { groupLabel, MY_GROUPS_LABEL } from "@/lib/groups/labels/labels";
import { isGroupAdmin } from "@/lib/groups/role/role";

// The label each area wears in the trail. Tasks is the group's own path, so it
// reads as the work rather than as the rail's "Workspace" band.
const AREAS: Record<GroupArea, string> = {
  tasks: "Tasks",
  stats: "Stats",
  labels: "Labels",
  overview: "Overview",
  settings: "Group settings",
};

// The order the rail shows them in: what a group is for, then the group itself.
const AREA_ORDER: GroupArea[] = ["tasks", "stats", "labels", "overview", "settings"];

/** The two ways into a group, which is all the list itself offers. */
function waysIn(): CrumbItem[] {
  return [
    { href: "/app/groups/new", label: "Create a group", icon: Plus },
    { href: "/app/groups/join", label: "Join a group", icon: KeyRound },
  ];
}

/**
 * Lists every group, with the open one checked. The two ways in are not here:
 * they belong to the list crumb beside it, so neither dropdown repeats the
 * other.
 *
 * @param groups Every group the caller is in.
 * @param uid The open group.
 */
function groupItems(groups: MyGroup[], uid: string): CrumbItem[] {
  return (
    groups
      .map((group) => ({
        label: groupLabel(group.name),
        href: group.uid ? groupPath(group.uid) : "",
        current: group.uid === uid,
      }))
      // A group the backend named no uid for has nowhere to point, and two of
      // them would key the list on one href.
      .filter((item) => item.href !== "")
  );
}

/** Builds the path an area opens at, the tasks being the group's own. */
function areaHref(group: string, area: GroupArea): string {
  return area === "tasks" ? group : `${group}/${area}`;
}

/**
 * Lists a group's areas, with the open one checked.
 *
 * @param group The group's own path, which the tasks are.
 * @param open The area the path is in.
 */
function areaItems(group: string, open: GroupArea): CrumbItem[] {
  return AREA_ORDER.map((area) => ({
    label: AREAS[area],
    href: areaHref(group, area),
    current: area === open,
    // The rule falls above the first area that is about the group itself
    // rather than about the work it is for.
    divider: area === "overview",
  }));
}

/**
 * Lists the sections of the area a path is in, as the rail names them.
 *
 * @param uid The open group.
 * @param pathname The path on screen.
 * @param admin Whether the reader administers the group, which is three more
 * sections under its settings.
 */
function sectionItems(uid: string, pathname: string, admin: boolean): CrumbItem[] {
  const [area] = navSections(uid, pathname, admin);

  return (
    (area?.items ?? [])
      // The way back out is not one of the sections it sits above.
      .filter((item) => !item.back)
      .map((item) => ({
        label: item.label,
        icon: item.icon,
        href: item.href,
        current: item.href === pathname,
      }))
  );
}

/**
 * Builds the trail for a path.
 *
 * @param pathname The path on screen.
 * @param groups Every group the caller is in, which is the group crumb's list.
 * @returns One crumb per level, the list alone on any path outside a group.
 */
export function buildCrumbs(pathname: string, groups: MyGroup[]): Crumb[] {
  const uid = openGroupUid(pathname);
  const list: Crumb = {
    level: "list",
    label: MY_GROUPS_LABEL,
    href: "/app",
    opens: "Add a group",
    items: waysIn(),
  };

  if (!uid) return [list];

  const group = groups.find((candidate) => candidate.uid === uid);
  const path = groupPath(uid);
  const area = openGroupArea(path, pathname);
  const trail: Crumb[] = [
    list,
    {
      level: "group",
      // A group the list has not answered with is still the open group, so the
      // crumb names the path rather than dropping out of the trail.
      label: group ? groupLabel(group.name) : "Group",
      href: path,
      opens: "Switch group",
      items: groupItems(groups, uid),
    },
    {
      level: "area",
      label: AREAS[area],
      href: areaHref(path, area),
      opens: "Switch area",
      items: areaItems(path, area),
    },
  ];

  // Only the two areas with sections of their own earn a fourth crumb: the
  // three a group is for are a screen each, and the trail stops at them.
  if (!areaHasSections(area)) return trail;

  const sections = sectionItems(uid, pathname, isGroupAdmin(group?.myRole));
  const open = sections.find((section) => section.current);

  // Only an area's own section earns the fourth crumb, so the moment before a
  // bare `/overview` redirects does not show an empty one.
  if (!open?.href) return trail;

  return [
    ...trail,
    {
      level: "section",
      label: open.label,
      href: open.href,
      opens: "Switch section",
      items: sections,
    },
  ];
}

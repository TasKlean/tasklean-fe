/**
 * One entry in a group's navigation, wherever it is shown: the rail, the strip
 * above a section, or the menu in a phone's bottom bar. Only the shape differs,
 * so the three cannot disagree about what a section is called.
 */

import Link from "next/link";
import type { GroupNavItem } from "@/components/app/group/shell/group-nav/group-nav.types";
import { itemTone } from "@/components/app/group/shell/group-nav/item-tone";

type NavEntryProps = {
  item: GroupNavItem;
  open: boolean;
  // The layout classes for where this entry sits, which is all that differs.
  shape: string;
  // How the text beside the icon hides, where it does.
  away?: string;
  onChoose?: () => void;
};

/** Renders one of a group's sections as a link. */
export function NavEntry({ item, open, shape, away = "", onChoose }: Readonly<NavEntryProps>) {
  const Icon = item.icon;

  return (
    <Link
      href={item.href}
      aria-current={open ? "page" : undefined}
      // Named in full, because a collapsed rail hides the label beside the icon.
      aria-label={item.label}
      onClick={onChoose}
      className={`${shape} ${itemTone(open, item.destructive === true)}`}
    >
      <Icon className="size-4 shrink-0" aria-hidden />
      <span className={away}>{item.label}</span>
    </Link>
  );
}

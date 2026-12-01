/**
 * One row in a filter menu's panel: a link that narrows the trail, ticked when
 * the feed is already reading it. Shared by both menus, so the wording that
 * says somebody has left the group lives in one place.
 */

import { Check } from "lucide-react";
import Link from "next/link";
import { ROW, ROW_OFF, ROW_ON } from "@/components/common/filter-menu/filter-menu.styles";

type FilterMenuRowProps = {
  href: string;
  // Whether the feed is already narrowed to this choice.
  here: boolean;
  name: string;
  // What this row being gone is called, where it is: a member who left, or a
  // thing the group deleted, in that kind's own words. The divider over the
  // block is the visible mark, so this only reaches assistive tech, and a
  // choice that cannot be gone passes none, such as "Anyone".
  note?: string;
  onPick: () => void;
};

/** Renders one choice, saying so where what it names is gone. */
export function FilterMenuRow({ href, here, name, note, onPick }: Readonly<FilterMenuRowProps>) {
  return (
    <li>
      <Link
        href={href}
        aria-current={here ? "page" : undefined}
        // The divider that marks the block is hidden, so the row is where a
        // reader who cannot see it is told.
        aria-label={note ? `${name}, ${note}` : undefined}
        onClick={onPick}
        className={`${ROW} ${here ? ROW_ON : ROW_OFF}`}
      >
        <Check className={`size-4 shrink-0 ${here ? "" : "invisible"}`} aria-hidden />
        <span className="truncate">{name}</span>
      </Link>
    </li>
  );
}

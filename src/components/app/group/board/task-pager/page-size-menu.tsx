/**
 * How many tasks a page holds, as a dropdown at the end of the pager's row.
 *
 * A disclosure rather than a listbox: the rows are links, so the server decides
 * which size is on and the only thing JavaScript does here is open the panel.
 * It opens upward, sitting at the foot of the board, and the chevron says so.
 */

"use client";

import { ChevronUp } from "lucide-react";
import { PILL } from "@/components/app/group/board/task-pager/task-pager.styles";
import { FilterMenuRow } from "@/components/common/filter-menu/filter-menu-row";
import { PANEL_UP } from "@/components/common/filter-menu/filter-menu.styles";
import { useDisclosure } from "@/hooks/use-disclosure/use-disclosure";
import { DEFAULT_PAGE_SIZE, boardHref } from "@/lib/tasks/filter/filter";
import { TASK_PAGE_SIZES, type TaskQuery } from "@/lib/tasks/filter/filter.types";

type PageSizeMenuProps = {
  path: string;
  query: TaskQuery;
};

const AXIS = "Tasks per page";

/** Renders the pill naming the size in force and, open, a row per size. */
export function PageSizeMenu({ path, query }: Readonly<PageSizeMenuProps>) {
  const { open, toggle, close, root, trigger } = useDisclosure();

  return (
    <div ref={root} className="relative shrink-0">
      <button
        ref={trigger}
        type="button"
        aria-haspopup="true"
        aria-expanded={open}
        aria-label={`${AXIS}: ${query.size}`}
        onClick={toggle}
        className={PILL}
      >
        <span className="truncate">{query.size} per page</span>
        <ChevronUp className="size-3.5 shrink-0" aria-hidden />
      </button>

      {open ? (
        // Hung from the right, the control sitting at the end of its row: a
        // panel anchored left would run off a phone.
        <ul className={`${PANEL_UP} right-0 w-max`} aria-label={AXIS}>
          {TASK_PAGE_SIZES.map((size) => (
            // A client navigation does not remount this, so the panel is told
            // to close rather than being left hanging over the board.
            <FilterMenuRow
              key={size}
              href={boardHref(path, query, { size })}
              here={size === query.size}
              name={size === DEFAULT_PAGE_SIZE ? `${size} (default)` : String(size)}
              onPick={close}
            />
          ))}
        </ul>
      ) : null}
    </div>
  );
}

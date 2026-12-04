/**
 * Moving between the board's pages, and how many rows a page holds. Links
 * rather than presses, because both live in the URL: a reader can bookmark
 * page three and the back button walks back through the pages they read.
 *
 * The total is not here. It sits on the bar's own rule, above the list, where
 * it reads once rather than under whatever the last page happened to show.
 */

import { ChevronLeft, ChevronRight } from "lucide-react";
import Link from "next/link";
import { PageSizeMenu } from "@/components/app/group/board/task-pager/page-size-menu";
import { COUNT, PILL, PILL_OFF } from "@/components/app/group/board/task-pager/task-pager.styles";
import { boardHref } from "@/lib/tasks/filter/filter";
import type { TaskQuery } from "@/lib/tasks/filter/filter.types";

type TaskPagerProps = {
  path: string;
  query: TaskQuery;
  totalPages: number;
  // Whether there is anything to page through, which is the one thing the
  // count is still read for here.
  totalTasks: number;
};

/** Renders the two steps and the size dropdown, or the dropdown alone. */
export function TaskPager({ path, query, totalPages, totalTasks }: Readonly<TaskPagerProps>) {
  if (totalTasks === 0) return null;

  return (
    <div className="gap-space-xs pt-space-xs flex flex-wrap items-center justify-end">
      {totalPages > 1 ? (
        <div className="flex items-center gap-0.5">
          {query.page > 1 ? (
            <Link
              href={boardHref(path, query, { page: query.page - 1 })}
              rel="prev"
              className={PILL}
            >
              <ChevronLeft className="size-3.5 shrink-0" aria-hidden />
              Previous
            </Link>
          ) : (
            <span className={PILL_OFF} aria-hidden>
              <ChevronLeft className="size-3.5 shrink-0" />
              Previous
            </span>
          )}

          <p className={COUNT}>
            Page {query.page} of {totalPages}
          </p>

          {query.page < totalPages ? (
            <Link
              href={boardHref(path, query, { page: query.page + 1 })}
              rel="next"
              className={PILL}
            >
              Next
              <ChevronRight className="size-3.5 shrink-0" aria-hidden />
            </Link>
          ) : (
            <span className={PILL_OFF} aria-hidden>
              Next
              <ChevronRight className="size-3.5 shrink-0" />
            </span>
          )}
        </div>
      ) : null}

      <PageSizeMenu path={path} query={query} />
    </div>
  );
}

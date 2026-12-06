/**
 * The shell for one group. The rail owns the group's identity, so every screen
 * inside it is only its own section, and it runs down the left edge of the
 * window rather than inside the page's own column.
 *
 * The group is read here but never awaited here: a layout that awaits cannot
 * render its children until it finishes, which made every section's own reads
 * queue behind this one. The rail, the bar and the failure notice each suspend
 * on it instead.
 */

import { Suspense } from "react";
import { loadGroup } from "@/app/(app)/app/groups/[uid]/group.helpers";
import { RailSkeleton } from "@/components/app/group/shell/rail-skeleton";
import { SECTION_COLUMN } from "@/components/app/group/shell/shell.styles";
import { ShellBar } from "@/components/app/group/shell/shell-bar";
import { ShellFailure } from "@/components/app/group/shell/shell-failure";
import { ShellRail } from "@/components/app/group/shell/shell-rail";

// The cap is not here: a section applies `SECTION_COLUMN` itself, so the board
// can give it up in the cards layout.
const COLUMN = "px-margin md:px-margin-tablet lg:px-margin-desktop gap-space-lg flex flex-col";

// The strip sits right above the section on a phone and the pill floats over
// the end of it, so neither the usual top margin nor the usual bottom one fits.
const SECTION = `${COLUMN} pt-space-lg pb-space-3xl lg:py-space-xl`;

// A group that would not load has no rail and no sections, so its message wears
// the column a section would have.
const FAILURE = `${SECTION} ${SECTION_COLUMN}`;

/** Renders a group's chrome around one of its sections. */
export default async function GroupLayout({ children, params }: LayoutProps<"/app/groups/[uid]">) {
  const { uid } = await params;
  const group = loadGroup(uid);

  return (
    // `items-start` rather than `items-stretch`: the rail sticks to the viewport
    // at `lg`, and a stretched flex item would be as tall as the page instead.
    <div className="flex flex-col lg:min-h-full lg:flex-row lg:items-start">
      <Suspense fallback={<RailSkeleton />}>
        <ShellRail uid={uid} group={group} />
      </Suspense>

      <div className="min-w-0 lg:flex-1">
        {/* Beside the section rather than around it: every section renders
            nothing without a group, so the two never both draw. */}
        <Suspense fallback={null}>
          <ShellFailure group={group} className={FAILURE} />
        </Suspense>

        <div className={SECTION}>{children}</div>
      </div>

      <Suspense fallback={null}>
        <ShellBar uid={uid} group={group} />
      </Suspense>
    </div>
  );
}

import type { Metadata } from "next";
import { Suspense } from "react";
import { BoardContent } from "@/components/app/group/board/board-content/board-content";
import { BoardSkeleton } from "@/components/app/group/board/board-skeleton/board-skeleton";
import { SECTION_COLUMN } from "@/components/app/group/shell/shell.styles";
import { getGroup } from "@/lib/groups/groups";
import { groupLabel } from "@/lib/groups/labels/labels";
import type { TaskSearchParams } from "@/lib/tasks/filter/filter.types";
import { readBoardView } from "@/lib/tasks/view/view";
import { readTimeZone } from "@/lib/time/zone/zone-cookie";

/**
 * Titles the tab with the group's own name.
 *
 * @returns The name, or the generic title: a failure here must not take the
 * page, which reports the same load through the shell.
 */
export async function generateMetadata({
  params,
}: PageProps<"/app/groups/[uid]">): Promise<Metadata> {
  const { uid } = await params;

  try {
    const group = await getGroup(uid);
    return { title: groupLabel(group.name) };
  } catch {
    return { title: "Group" };
  }
}

/**
 * Renders a group's board, which is what opening a group shows.
 *
 * Nothing here is read over the network: the column and a standing-in board go
 * out at once and `BoardContent` streams in behind the boundary. The two cookies
 * are awaited because the layout the reader chose decides both the column and
 * the shape of what stands in, and neither costs a request.
 *
 * `new` and `join` are static segments, so Next matches those routes ahead of
 * this one; a uid is a UUID and can never collide with either.
 */
export default async function GroupTasksPage({
  params,
  searchParams,
}: PageProps<"/app/groups/[uid]">) {
  const { uid } = await params;
  const asked = (await searchParams) as TaskSearchParams;

  const [timeZone, view] = await Promise.all([readTimeZone(), readBoardView()]);

  return (
    // The cards layout gives up the app's column so a wide screen fits more
    // across. The group's name in the rail is this screen's heading.
    <section
      className={`gap-space-md flex flex-col ${view === "cards" ? "w-full" : SECTION_COLUMN}`}
    >
      {/* Deliberately unkeyed: a filter press, a page turn and opening a task
          are all transitions, so the board already on screen stays put. */}
      <Suspense fallback={<BoardSkeleton view={view} />}>
        <BoardContent uid={uid} asked={asked} view={view} timeZone={timeZone} />
      </Suspense>
    </section>
  );
}

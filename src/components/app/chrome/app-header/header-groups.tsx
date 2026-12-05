/**
 * The header's two group controls, which share one read. They sit here rather
 * than in the header itself so they suspend together and the rest of the chrome
 * paints without waiting on them.
 */

import { GroupBreadcrumb } from "@/components/app/chrome/group-breadcrumb/group-breadcrumb";
import { GroupSwitcher } from "@/components/app/chrome/group-switcher/group-switcher";
import type { MyGroup } from "@/lib/groups/groups.types";

type HeaderGroupsProps = {
  groups: Promise<MyGroup[]>;
};

/**
 * Renders the switcher and the trail once the caller's groups have arrived.
 *
 * @param groups The read, still in flight. Awaiting it here rather than in the
 * layout is what lets the page below start its own reads at the same time: a
 * layout that awaits has to finish before its children render at all.
 */
export async function HeaderGroups({ groups }: Readonly<HeaderGroupsProps>) {
  const mine = await groups;

  return (
    <>
      {/* The switcher stands in for the whole trail below `lg`, where four
          pills do not fit beside a brand and an avatar. */}
      <div className="min-w-0 lg:hidden">
        <GroupSwitcher groups={mine} />
      </div>

      <GroupBreadcrumb groups={mine} />
    </>
  );
}

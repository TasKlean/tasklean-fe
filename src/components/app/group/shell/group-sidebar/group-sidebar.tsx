/**
 * A group's rail, down the left edge of the window: which group you are in, the
 * sections it holds, and a press that narrows it to icons. Below `lg` there is
 * no rail, so the card and a scrollable strip sit above the content instead and
 * there is nothing to collapse.
 *
 * At `lg` it stands still while the section beside it scrolls, by sticking at
 * the header's height and taking the rest of the viewport.
 */

"use client";

import { PanelLeftClose, PanelLeftOpen } from "lucide-react";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { GroupNav } from "@/components/app/group/shell/group-nav/group-nav";
import {
  areaHasSections,
  groupPath,
  openGroupArea,
} from "@/components/app/group/shell/group-nav/open-group-area";
import { GroupSummary } from "@/components/app/group/shell/group-sidebar/group-summary";
import { RAIL, RAIL_TOP, RAIL_WIDTH } from "@/components/app/group/shell/shell.styles";

type GroupSidebarProps = {
  uid: string;
  name: string;
  photoUid: string | null;
  description: string | null;
  memberCount: number | null;
  admin: boolean;
};

/** Renders a group's rail around its sections. */
export function GroupSidebar({
  uid,
  name,
  photoUid,
  description,
  memberCount,
  admin,
}: Readonly<GroupSidebarProps>) {
  const [collapsed, setCollapsed] = useState(false);
  const Toggle = collapsed ? PanelLeftOpen : PanelLeftClose;
  // An area brings a menu of its own, which is what the card's space pays for.
  // Stats and Labels are areas too and bring none, so the card stays on both.
  const inArea = areaHasSections(openGroupArea(groupPath(uid), usePathname()));

  return (
    <div
      className={`${RAIL} ${inArea ? RAIL_TOP.area : RAIL_TOP.tasks} ${collapsed ? "lg:w-20" : RAIL_WIDTH}`}
    >
      <GroupSummary
        name={name}
        photoUid={photoUid}
        description={description}
        memberCount={memberCount}
        admin={admin}
        collapsed={collapsed}
        inArea={inArea}
      />

      {/* The nav and the press that narrows it are one block, so the gap
          between them is the small one and the rail's own gap stays above it. */}
      <div className="gap-space-xs flex min-h-0 flex-col lg:flex-1">
        <GroupNav uid={uid} collapsed={collapsed} admin={admin} />

        <div className={`hidden lg:flex ${collapsed ? "lg:justify-center" : "lg:justify-end"}`}>
          <button
            type="button"
            onClick={() => setCollapsed((wasCollapsed) => !wasCollapsed)}
            aria-label={collapsed ? "Expand the sidebar" : "Collapse the sidebar"}
            className="text-muted-foreground hover:bg-muted hover:text-foreground flex size-11 items-center justify-center rounded-xl transition-colors"
          >
            <Toggle className="size-5" aria-hidden />
          </button>
        </div>
      </div>
    </div>
  );
}

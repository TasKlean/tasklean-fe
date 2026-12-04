/**
 * The people who have left, behind a press at the foot of the list.
 *
 * Their work is kept, since the window's totals include it, but a place is
 * about who is keeping the household going now. Collapsed to begin with: a
 * household that has seen a few people through would otherwise read as a list
 * of leavers.
 */

"use client";

import { ChevronDown } from "lucide-react";
import { useState } from "react";
import { Avatar } from "@/components/common/avatar/avatar";
import { CAPTION } from "@/components/app/group/stats/stats.styles";
import { GONE_LABEL, shareName, workDetail } from "@/lib/stats/share/share";
import type { MemberShare } from "@/lib/stats/stats.types";

type FormerBlockProps = {
  former: readonly MemberShare[];
};

const HEADING = "Past members";

/** Renders the press and, open, a row for each of them. */
export function FormerBlock({ former }: Readonly<FormerBlockProps>) {
  const [open, setOpen] = useState(false);

  return (
    <div className="pt-space-md border-border/60 border-t">
      <button
        type="button"
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        className="text-label-lg text-muted-foreground hover:text-foreground focus-visible:ring-ring gap-space-sm flex min-h-11 w-full items-center justify-between rounded-md transition-colors focus-visible:ring-2 focus-visible:outline-none"
      >
        <span>
          {HEADING} ({former.length})
        </span>

        <ChevronDown
          className={`size-5 shrink-0 motion-safe:transition-transform ${open ? "rotate-180" : ""}`}
          aria-hidden
        />
      </button>

      {open ? (
        <ul className="gap-space-sm mt-space-sm flex flex-col" aria-label={HEADING}>
          {former.map((share, index) => (
            <li
              key={share.member?.memberUid ?? index}
              className="bg-muted/40 p-space-sm gap-space-sm flex items-center rounded-lg"
            >
              <Avatar
                photoUid={share.member?.photoUid}
                photoUrl={share.member?.photoUrl}
                name={share.member?.name}
                lastName={share.member?.lastName}
                size="xs"
              />

              <div className="min-w-0 flex-1">
                <p className="text-body-md text-muted-foreground truncate">{shareName(share)}</p>
                <p className="text-label-sm text-muted-foreground">{GONE_LABEL}</p>
              </div>

              <p className={`${CAPTION} shrink-0`}>{workDetail(share)}</p>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

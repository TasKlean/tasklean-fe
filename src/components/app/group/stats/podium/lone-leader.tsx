/**
 * The one person who worked, where a podium would be a step with nobody beside
 * it. The picture is the bigger one, since there is width to spend on it.
 */

import { Crown } from "lucide-react";
import { Avatar } from "@/components/common/avatar/avatar";
import { metricLabel, shareName, workDetail } from "@/lib/stats/share/share";
import type { ShareRow } from "@/lib/stats/share/share.types";
import type { ShareMetric } from "@/lib/stats/window/window.types";

type LoneLeaderProps = {
  // Absent where the window has rounds but no row the roster could place them
  // on, which the backend answers for a group whose members have all left.
  row?: ShareRow;
  by: ShareMetric;
};

/** Renders the leader, their figure and what their work was made of. */
export function LoneLeader({ row, by }: Readonly<LoneLeaderProps>) {
  if (!row) return <p className="text-body-md text-primary-foreground/80">Nobody yet</p>;

  return (
    <div className="gap-space-sm flex min-w-0 items-center">
      <Avatar
        photoUid={row.share.member?.photoUid}
        photoUrl={row.share.member?.photoUrl}
        name={row.share.member?.name}
        lastName={row.share.member?.lastName}
        size="md"
      />

      <div className="min-w-0">
        <p className="text-title-md gap-space-xs flex min-w-0 items-center">
          <Crown className="size-4 shrink-0" aria-hidden />
          <span className="truncate">{shareName(row.share)}</span>
        </p>

        <p className="text-label-md text-primary-foreground/75">{metricLabel(row.share, by)}</p>

        <p className="text-label-sm text-primary-foreground/75">{workDetail(row.share)}</p>
      </div>
    </div>
  );
}

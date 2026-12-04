/**
 * What the share says for a window nobody worked. The chips above already name
 * the window, so this does not repeat it.
 */

import { ChartColumn } from "lucide-react";
import { CARD } from "@/components/app/group/stats/stats.styles";

/** Renders the empty share. */
export function NoStats() {
  return (
    <div className={`${CARD} p-space-lg gap-space-xs flex flex-col items-center text-center`}>
      <ChartColumn className="text-muted-foreground size-8" aria-hidden />

      <p className="text-body-lg-strong text-foreground">Nothing recorded in this window</p>

      <p className="text-body-md text-muted-foreground">
        Complete a task on the board and the round will count here.
      </p>
    </div>
  );
}

/**
 * The Complete press where there is no round for this reader to record: one
 * already done ahead of schedule, or a task somebody else is holding. Grey,
 * and it says which.
 */

import type { LucideIcon } from "lucide-react";
import {
  HELD,
  PRESS_ICON,
  SIZES,
} from "@/components/app/group/board/task-panel/complete-button/complete-button.styles";

type DeadPressProps = {
  Mark: LucideIcon;
  reason: string;
  // The header's press is a pill beside the task's name; the footer's takes
  // the width of its row.
  size: "sm" | "lg";
};

/** Renders the dead press and what it says instead. */
export function DeadPress({ Mark, reason, size }: Readonly<DeadPressProps>) {
  return (
    <button type="button" disabled className={`${HELD} ${SIZES[size]}`}>
      <Mark className={PRESS_ICON} aria-hidden />
      <span className="truncate">{reason}</span>
    </button>
  );
}

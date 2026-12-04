/**
 * Which way the rounds moved against the window before, under the rule of the
 * card that counts them.
 *
 * The drift is a mark beside the words rather than the message: a rise is
 * coloured and a fall is not, since fewer rounds than last week is a quiet week
 * and not a failure, and the sentence says which either way.
 */

import { type LucideIcon, Minus, TrendingDown, TrendingUp } from "lucide-react";
import { CHIP_SOFT, CHIP_UP } from "@/components/app/group/stats/stats.styles";
import type { Trend } from "@/lib/stats/share/share.types";

type TrendChipProps = {
  trend: Trend;
};

const DRIFT: Record<Trend["direction"], LucideIcon> = {
  up: TrendingUp,
  down: TrendingDown,
  level: Minus,
};

/** Renders the trend as a chip, marked with the way it went. */
export function TrendChip({ trend }: Readonly<TrendChipProps>) {
  const Drift = DRIFT[trend.direction];

  return (
    <span className={trend.direction === "up" ? CHIP_UP : CHIP_SOFT}>
      <Drift className="size-3.5 shrink-0" aria-hidden />
      {trend.text}
    </span>
  );
}

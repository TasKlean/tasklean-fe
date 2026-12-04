/**
 * The window's titles, one quiet card each. The mark comes from the title's own
 * kind rather than from its words, so the two cannot drift apart.
 *
 * Quieter than the cards above them on purpose: a title is a footnote the
 * window earned, not one of its figures.
 */

import { Clock, Hourglass, ListChecks, type LucideIcon, TrendingUp, Zap } from "lucide-react";
import { CARD_QUIET, TILE } from "@/components/app/group/stats/stats.styles";
import type { ShareTitle, ShareTitleKind } from "@/lib/stats/share/share.types";

type TitleCardsProps = {
  titles: readonly ShareTitle[];
};

const MARK: Record<ShareTitleKind, LucideIcon> = {
  minutes: Clock,
  rounds: ListChecks,
  marathon: Hourglass,
  quick: Zap,
  climber: TrendingUp,
};

/** Renders one card per title the window earned. */
export function TitleCards({ titles }: Readonly<TitleCardsProps>) {
  return (
    <ul className="gap-space-sm grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3">
      {titles.map((title) => {
        const Icon = MARK[title.kind];

        return (
          <li key={title.kind} className={`${CARD_QUIET} p-space-md gap-space-sm flex items-start`}>
            <span className={`${TILE} bg-card text-foreground`}>
              <Icon className="size-5" aria-hidden />
            </span>

            <div className="min-w-0">
              <p className="text-label-md text-muted-foreground">{title.label}</p>

              <p className="text-body-lg-strong text-foreground truncate">{title.name}</p>

              <p className="text-label-md text-muted-foreground">{title.detail}</p>
            </div>
          </li>
        );
      })}
    </ul>
  );
}

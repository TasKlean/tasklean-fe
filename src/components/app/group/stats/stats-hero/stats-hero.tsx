/**
 * What the window came to, in three cards: the time, the rounds, and who is
 * ahead.
 *
 * The podium takes the brand-filled card, so the thing a household opens this
 * page for is the thing the page leads with. Three across only from `xl`: at
 * `lg` the rail leaves each card 232px, where three steps crowd.
 */

import { Clock, ListChecks, Trophy } from "lucide-react";
import { LoneLeader } from "@/components/app/group/stats/podium/lone-leader";
import { Podium } from "@/components/app/group/stats/podium/podium";
import { HeroCard } from "@/components/app/group/stats/stats-hero/hero-card";
import {
  CAPTION,
  CHIP_ON,
  CHIP_SOFT,
  CHIP_UP,
  FIGURE,
  UNIT,
} from "@/components/app/group/stats/stats.styles";
import { titleFor, workedLabel } from "@/lib/stats/share/share";
import type { ShareTable, ShareTitle, Trend } from "@/lib/stats/share/share.types";
import type { TaskStats } from "@/lib/stats/stats.types";
import type { ShareMetric } from "@/lib/stats/window/window.types";

type StatsHeroProps = {
  stats: TaskStats;
  table: ShareTable;
  titles: readonly ShareTitle[];
  trend: Trend | null;
  by: ShareMetric;
};

// A podium of one is a line with a crown on it, so the steps are drawn only
// once somebody has been beaten.
const PODIUM_MIN = 2;

const STEPS = 3;

/** Renders the three cards the window is read off. */
export function StatsHero({ stats, table, titles, trend, by }: Readonly<StatsHeroProps>) {
  const perRound = stats.totalRounds > 0 ? Math.round(stats.totalMinutes / stats.totalRounds) : 0;
  const pitched = table.rows.filter((row) => row.share.roundsDone > 0).length;
  const steps = table.rows.filter((row) => row.share.roundsDone > 0).slice(0, STEPS);
  const leader = steps[0];
  const title = leader ? titleFor(titles, leader.share.member?.memberUid) : null;

  return (
    <div className="gap-space-md grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3">
      <HeroCard
        label="Time recorded"
        Icon={Clock}
        tile="bg-secondary text-secondary-foreground"
        footer={
          perRound > 0 ? <span className={CHIP_SOFT}>About {perRound} min a round</span> : null
        }
      >
        <p className={FIGURE}>{workedLabel(stats.totalMinutes)}</p>
        <p className={CAPTION}>{stats.totalMinutes} minutes of work</p>
      </HeroCard>

      <HeroCard
        label="Rounds done"
        Icon={ListChecks}
        tile="bg-success-subtle text-success-subtle-foreground"
        footer={
          trend ? (
            <span className={trend.direction === "up" ? CHIP_UP : CHIP_SOFT}>{trend.text}</span>
          ) : null
        }
      >
        <p className="gap-space-xs flex items-baseline">
          <span className={FIGURE}>{stats.totalRounds}</span>
          <span className={UNIT}>rounds</span>
        </p>
        <p className={CAPTION}>
          {pitched} of {table.rows.length} {table.rows.length === 1 ? "member" : "members"} pitched
          in
        </p>
      </HeroCard>

      <HeroCard
        label="Podium"
        Icon={Trophy}
        tile="bg-primary-foreground/15 text-primary-foreground"
        filled
        wide
        footer={
          title ? (
            <span className={CHIP_ON}>
              {title.label}, {title.detail}
            </span>
          ) : null
        }
      >
        {steps.length >= PODIUM_MIN ? (
          <Podium rows={steps} by={by} />
        ) : (
          <LoneLeader row={leader} by={by} />
        )}
      </HeroCard>
    </div>
  );
}

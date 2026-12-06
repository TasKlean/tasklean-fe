import type { Metadata } from "next";
import { loadGroup } from "@/app/(app)/app/groups/[uid]/group.helpers";
import { loadShare } from "@/app/(app)/app/groups/[uid]/stats/page.helpers";
import { NoStats } from "@/components/app/group/stats/no-stats";
import { RangePicker } from "@/components/app/group/stats/range-picker/range-picker";
import { ShareList } from "@/components/app/group/stats/share-list/share-list";
import { StatsHero } from "@/components/app/group/stats/stats-hero/stats-hero";
import { TitleCards } from "@/components/app/group/stats/title-cards/title-cards";
import { SECTION_COLUMN } from "@/components/app/group/shell/shell.styles";
import { InfoTip } from "@/components/common/info-tip/info-tip";
import { LoadError } from "@/components/common/load-error";
import { roundsTrend, shareTable, shareTitles } from "@/lib/stats/share/share";
import { TREND_AGAINST, statsFilter } from "@/lib/stats/window/window";
import { readTimeZone } from "@/lib/time/zone/zone-cookie";

export const metadata: Metadata = {
  title: "Stats",
};

const INFO =
  "Who got through how much of this group's work, over the window you pick. Only completed rounds count.";

/**
 * Renders who did how much of this group's work over one window.
 *
 * The URL carries the window and the figure the rankings are read by, and the
 * backend answers the window. Nothing is narrowed or summed differently here:
 * the rows are re-ordered only where the reader asked for the other figure.
 */
export default async function GroupStatsPage({
  params,
  searchParams,
}: PageProps<"/app/groups/[uid]/stats">) {
  const { uid } = await params;
  const path = `/app/groups/${encodeURIComponent(uid)}/stats`;

  const filter = statsFilter(await searchParams);
  // Read before the share: the window the URL carries is in calendar days, and
  // only the reader's zone says which instants those are.
  const timeZone = await readTimeZone();
  // One instant for the whole screen, so the window, the days it names and the
  // trend all agree, and the browser hydrates to what the server drew.
  const now = new Date();

  // Run together: the share needs nothing from the group but the member uid the
  // rows are marked with, which is read below once both have landed.
  const [{ group }, loaded] = await Promise.all([
    loadGroup(uid),
    loadShare(uid, filter, now, timeZone),
  ]);

  // `ShellFailure` reports a group that would not load, in this screen's own
  // column, so there is nothing left here to say about one.
  if (!group) return null;

  const { stats, previous, shown, failure } = loaded;
  const table = shareTable(stats, filter.by);
  const titles = shareTitles(stats, previous);
  const against = filter.range ? TREND_AGAINST[filter.range] : undefined;
  const trend = previous ? roundsTrend(stats.totalRounds, previous.totalRounds, against) : null;

  return (
    <section className={`gap-space-lg flex flex-col ${SECTION_COLUMN}`}>
      <header className="gap-space-md flex flex-col lg:flex-row lg:items-end lg:justify-between">
        <div className="relative flex min-w-0 items-center gap-1">
          <h2 className="text-headline-sm text-foreground">Stats</h2>

          <InfoTip label="Stats" text={INFO} place="right" />
        </div>

        <RangePicker path={path} filter={filter} shown={shown} />
      </header>

      {failure ? <LoadError title="We could not load the stats." message={failure} /> : null}

      {!failure && stats.totalRounds === 0 ? <NoStats /> : null}

      {!failure && stats.totalRounds > 0 ? (
        <>
          <StatsHero stats={stats} table={table} titles={titles} trend={trend} by={filter.by} />

          <ShareList
            path={path}
            filter={filter}
            table={table}
            titles={titles}
            myMemberUid={group.myMemberUid}
          />

          {titles.length > 0 ? <TitleCards titles={titles} /> : null}
        </>
      ) : null}
    </section>
  );
}

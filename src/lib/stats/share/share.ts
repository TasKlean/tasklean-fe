/**
 * The numbers the share page shows that the endpoint does not send: each
 * member's place, their percentage, what an even split would be, and the
 * titles. All of it off one read, so the page costs no second call.
 *
 * The rows arrive busiest by minutes, and that order is kept until the reader
 * asks for another figure: ranking by rounds sorts a copy, with the backend's
 * own order as the tie-break, so the places and the list can never disagree.
 */

import type { ShareRow, ShareTable, ShareTitle, Trend } from "@/lib/stats/share/share.types";
import type { MemberShare, TaskStats } from "@/lib/stats/stats.types";
import type { ShareMetric } from "@/lib/stats/window/window.types";
import { fullName } from "@/lib/users/name/name";

// Below this a per-round average says more about one round than about how
// somebody works, so neither the Marathon nor the Quick draw title is given.
const ROUNDS_FOR_AVERAGE = 2;

/** What a row says about somebody who is no longer in the group. */
export const GONE_LABEL = "Left the group";

/**
 * Words an amount of work.
 *
 * @returns Hours and minutes, the minutes padded so a column of them lines up,
 * and the hour alone where it is exact. Zero is said as zero rather than as
 * "not set": nothing done is an answer.
 */
export function workedLabel(minutes: number): string {
  if (minutes <= 0) return "0m";
  if (minutes < 60) return `${minutes}m`;

  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;

  return rest === 0 ? `${hours}h` : `${hours}h ${String(rest).padStart(2, "0")}m`;
}

/** Names a round or several, for a sentence that counts them itself. */
function roundNoun(rounds: number): string {
  return rounds === 1 ? "round" : "rounds";
}

/** Counts rounds, in words. */
export function roundsLabel(rounds: number): string {
  return `${rounds} ${roundNoun(rounds)}`;
}

/** Reads whichever figure the rankings are being measured by. */
function metricValue(share: MemberShare, by: ShareMetric): number {
  return by === "rounds" ? share.roundsDone : share.minutes;
}

/** Words that figure, for a podium step or a bar that has room for one. */
export function metricLabel(share: MemberShare, by: ShareMetric): string {
  return by === "rounds" ? roundsLabel(share.roundsDone) : workedLabel(share.minutes);
}

/** Averages the minutes one round took, for the titles that compare them. */
function perRound(share: MemberShare): number {
  return share.roundsDone > 0 ? share.minutes / share.roundsDone : 0;
}

/** Words that average. */
function perRoundLabel(share: MemberShare): string {
  return `${Math.round(perRound(share))} min a round`;
}

/**
 * Says what a member's work was made of.
 *
 * @returns The rounds and the time they took, which is the one place a row
 * with rounds and no minutes at all is phrased: zero per cent would read as
 * having done nothing.
 */
export function workDetail(share: MemberShare): string {
  if (share.roundsDone === 0) return "Nothing yet";
  if (share.minutes === 0) return `${roundsLabel(share.roundsDone)}, no time recorded`;

  return `${roundsLabel(share.roundsDone)}, ${workedLabel(share.minutes)}`;
}

/**
 * Names whoever a row is about.
 *
 * @returns Their name, or the word that stands in for one the roster could not
 * resolve: a row is somebody's either way, and a blank would read as a bug.
 */
export function shareName(share: MemberShare): string {
  return fullName(share.member?.name, share.member?.lastName) || "Somebody";
}

/**
 * Names whoever a row is about, in as little width as possible.
 *
 * @returns Their first name, for a podium step 56px wide at the narrowest.
 * The whole name is in the list below and in the step's own reading.
 */
export function shortName(share: MemberShare): string {
  return share.member?.name?.trim() || shareName(share);
}

/**
 * Places the members who are still here and works out the even split.
 *
 * @param by Which figure to rank on, which the URL carries.
 * @returns The ranked rows, the people who have left unranked beside them, and
 * the fair share over the members who remain.
 */
export function shareTable(stats: TaskStats, by: ShareMetric): ShareTable {
  const total = by === "rounds" ? stats.totalRounds : stats.totalMinutes;
  // Stable, so members who did the same keep the order the backend sent, which
  // is minutes and then membership uid.
  const here = stats.members
    .filter((share) => !share.former)
    .sort((left, right) => metricValue(right, by) - metricValue(left, by));
  let rank = 0;
  let last: number | null = null;

  const rows: ShareRow[] = here.map((share, index) => {
    const value = metricValue(share, by);
    const tied = value === last;
    // Competition ranking: a tie takes the higher place and the place after it
    // is skipped, so the numbers still say how many are ahead.
    if (!tied) rank = index + 1;
    last = value;

    return { share, rank, tied, percent: total > 0 ? Math.round((value / total) * 100) : 0 };
  });

  const former = stats.members
    .filter((share) => share.former)
    .sort((left, right) => metricValue(right, by) - metricValue(left, by));

  return { rows, former, fairPercent: rows.length > 0 ? Math.round(100 / rows.length) : 0 };
}

/**
 * Picks the titles the window earned.
 *
 * @param stats The window itself.
 * @param previous The window before it, where there is one, for the title that
 * is about having moved.
 * @returns Only the titles somebody earned: a title needs work behind it, and
 * the two about averages need a second round to average over. Quick draw is
 * withheld where one person would hold it and Marathon both.
 */
export function shareTitles(stats: TaskStats, previous: TaskStats | null = null): ShareTitle[] {
  const titles: ShareTitle[] = [];
  const worked = stats.members.filter((share) => share.minutes > 0 || share.roundsDone > 0);
  if (worked.length === 0) return titles;

  const byMinutes = [...worked].sort((a, b) => b.minutes - a.minutes);
  const byRounds = [...worked].sort((a, b) => b.roundsDone - a.roundsDone);

  if (byMinutes[0].minutes > 0) {
    titles.push(title("minutes", "Most minutes", byMinutes[0], workedLabel(byMinutes[0].minutes)));
  }

  if (byRounds[0].roundsDone > 0) {
    titles.push(title("rounds", "Most rounds", byRounds[0], roundsLabel(byRounds[0].roundsDone)));
  }

  const averaged = worked
    .filter((share) => share.roundsDone >= ROUNDS_FOR_AVERAGE && share.minutes > 0)
    .sort((a, b) => perRound(b) - perRound(a));

  if (averaged.length > 0) {
    titles.push(title("marathon", "Marathon", averaged[0], perRoundLabel(averaged[0])));
  }

  const quickest = averaged.length > 1 ? averaged.at(-1) : undefined;
  if (quickest) {
    titles.push(title("quick", "Quick draw", quickest, perRoundLabel(quickest)));
  }

  const climber = climbed(stats, previous);
  if (climber) titles.push(climber);

  return titles;
}

/** Builds one title, which is the one place a row's own name is read for it. */
function title(
  kind: ShareTitle["kind"],
  label: string,
  share: MemberShare,
  detail: string,
): ShareTitle {
  return { kind, label, memberUid: share.member?.memberUid, name: shareName(share), detail };
}

/**
 * Finds the title a member earned, for the chip beside their name.
 *
 * @returns The first of them, the list being in the order the page would read
 * them out, or null for somebody who earned none.
 */
export function titleFor(
  titles: readonly ShareTitle[],
  memberUid: string | undefined,
): ShareTitle | null {
  if (!memberUid) return null;

  return titles.find((one) => one.memberUid === memberUid) ?? null;
}

/**
 * Finds whoever put the most minutes on their last window.
 *
 * @returns The title, or null where there is no earlier window or nobody rose
 * at all: a title for the least bad fall would be a joke at their expense.
 */
function climbed(stats: TaskStats, previous: TaskStats | null): ShareTitle | null {
  if (!previous) return null;

  const before = new Map(previous.members.map((share) => [share.member?.memberUid, share.minutes]));
  let best: { share: MemberShare; rise: number } | null = null;

  for (const share of stats.members) {
    const rise = share.minutes - (before.get(share.member?.memberUid) ?? 0);
    if (rise > 0 && (!best || rise > best.rise)) best = { share, rise };
  }

  if (!best) return null;

  return title("climber", "Climber", best.share, `up ${workedLabel(best.rise)}`);
}

/**
 * Compares a window with the one before it.
 *
 * @param against What that window is called, which the words read with.
 * @returns The line, or null where there is nothing to compare: a window with
 * no predecessor says nothing rather than reading as a standstill.
 */
export function roundsTrend(current: number, previous: number, against?: string): Trend | null {
  if (!against) return null;

  const diff = current - previous;
  if (diff === 0) return { text: `The same as ${against}`, direction: "level" };

  const moved = Math.abs(diff);

  return diff > 0
    ? { text: `${moved} more ${roundNoun(moved)} than ${against}`, direction: "up" }
    : { text: `${moved} fewer ${roundNoun(moved)} than ${against}`, direction: "down" };
}

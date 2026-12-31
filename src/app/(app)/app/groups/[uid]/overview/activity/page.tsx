import type { Metadata } from "next";
import { loadGroup } from "@/app/(app)/app/groups/[uid]/group.helpers";
import {
  loadActivityPageAction,
  searchTasksAction,
} from "@/app/(app)/app/groups/[uid]/overview/activity/actions/actions";
import {
  loadTrail,
  subjectName,
} from "@/app/(app)/app/groups/[uid]/overview/activity/page.helpers";
import { ActorMenu } from "@/components/app/group/overview/activity/actor-menu/actor-menu";
import { TypeMenu } from "@/components/app/group/overview/activity/type-menu/type-menu";
import { SECTION_COLUMN } from "@/components/app/group/shell/shell.styles";
import { ActivityEmpty } from "@/components/common/activity/activity-empty";
import { ActivityFeed } from "@/components/common/activity/activity-feed";
import { ClearFilters } from "@/components/common/filter-menu/clear-filters";
import { InfoTip } from "@/components/common/info-tip/info-tip";
import { DateMenu } from "@/components/common/activity/date-menu/date-menu";
import { LoadError } from "@/components/common/load-error";
import { dateChoices } from "@/lib/audit/dates/dates";
import { auditFilter, narrowsTrail } from "@/lib/audit/filter/filter";
import { getSession } from "@/lib/auth/session/session";
import { isGroupAdmin } from "@/lib/groups/role/role";
import { readTimeZone } from "@/lib/time/zone/zone-cookie";

export const metadata: Metadata = {
  title: "Activity",
};

// A member's rows are narrowed by the backend, so an empty feed is correct for
// them in a busy household and may never read as "nothing happened".
const QUIET_ADMIN = "Nothing has happened in this group yet.";

const QUIET_MEMBER =
  "Nothing here you can see yet. You will see what you do in this group, and what happens to the things you make.";

/**
 * Renders what has happened in this group, newest first.
 *
 * The backend narrows the rows per caller, so an admin and a member reading
 * this path see different feeds and different counts. The URL carries the
 * filter and the backend answers it; nothing is narrowed here.
 */
export default async function ActivityPage({
  params,
  searchParams,
}: PageProps<"/app/groups/[uid]/overview/activity">) {
  const { uid } = await params;
  const path = `/app/groups/${encodeURIComponent(uid)}/overview/activity`;

  // Started, not awaited: only an actor filter needs the role, so the feed and
  // its names are read while the group still is.
  const groupRead = loadGroup(uid);

  const session = await getSession();
  // Read before the feed: the range the URL carries is in calendar days, and
  // only the reader's zone says which instants those are.
  const timeZone = await readTimeZone();
  // One instant for the whole screen, so the presets, the day headings and
  // every "2 hours ago" agree, and the browser hydrates to what was drawn.
  const now = new Date();

  // The feed and the roster the names come from, with a dead session and a
  // group that is not the reader's already turned into a redirect.
  const [{ page, subjects, failure, filter }, { group }] = await Promise.all([
    loadTrail(uid, auditFilter(await searchParams), timeZone, groupRead, session?.userUid),
    groupRead,
  ]);

  // `ShellFailure` reports a group that would not load, in this screen's own
  // column, so there is nothing left here to say about one.
  if (!group) return null;

  const admin = isGroupAdmin(group.myRole);
  const names = subjects.names;
  const ranges = dateChoices(now, timeZone);
  // The three slots below are keyed because they reach a client component as
  // props, where React validates them as list children and asks for one.
  const heading = (
    <div key="heading" className="relative flex min-w-0 items-center gap-1">
      <h2 className="text-headline-sm text-foreground">Activity</h2>

      <InfoTip
        label="Activity"
        text={
          admin
            ? "Everything that has happened in this group, which you can filter."
            : "What you have done here and what happened to the things you made, which you can filter."
        }
        place="right"
      />
    </div>
  );

  // Only an admin may ask for another member's actions, so a plain member is
  // offered no control rather than one that earns a refusal.
  const actors = admin ? subjects.actors : [];
  const menu = (
    <div key="menu" className="gap-space-sm flex items-center sm:mr-auto">
      <TypeMenu
        path={path}
        filter={filter}
        members={subjects.members}
        tasks={subjects.tasks}
        categories={subjects.categories}
        tags={subjects.tags}
        // Bound here, so the box asks about this group's tasks without the
        // panel holding the group it is reading.
        onSearchTasks={searchTasksAction.bind(null, uid)}
        pinned={subjectName(uid, filter, group.name, names)}
      />
      {actors.length > 0 ? <ActorMenu path={path} filter={filter} actors={actors} /> : null}
    </div>
  );
  const dates = <DateMenu key="dates" path={path} filter={filter} choices={ranges} />;
  // Keyed like the other slots, since it reaches the feed as a named prop.
  const clear = <ClearFilters key="clear" path={path} narrowed={narrowsTrail(filter)} />;

  if (failure || page.entries.length === 0) {
    return (
      <section className={`gap-space-md flex flex-col ${SECTION_COLUMN}`}>
        {heading}
        <div className="gap-space-xs flex flex-col">
          <div className="gap-space-sm flex flex-col sm:flex-row sm:items-center sm:justify-end">
            {menu}
            {dates}
          </div>
          {clear}
        </div>
        {failure ? (
          <LoadError title="We could not load the activity." message={failure} />
        ) : (
          <ActivityEmpty
            quiet={admin ? QUIET_ADMIN : QUIET_MEMBER}
            filtered={narrowsTrail(filter)}
          />
        )}
      </section>
    );
  }

  return (
    <section className={`gap-space-md flex flex-col ${SECTION_COLUMN}`}>
      <ActivityFeed
        // Keyed on the filter, so changing it mounts a feed holding the new
        // first page: React would otherwise keep the pages the old one had.
        key={`${filter.type ?? "all"}:${filter.ref}:${filter.actor}:${filter.from}:${filter.to}`}
        // Bound here, so the feed asks for more of this group's trail without
        // holding the group, which is the one thing about it that is not shared.
        loadMore={loadActivityPageAction.bind(null, uid)}
        first={page}
        viewerUid={session?.userUid ?? null}
        now={now}
        filter={filter}
        names={names}
        timeZone={timeZone}
        valueZone={group.timeZone ?? timeZone}
        // A member may only ask for their own actions, so only an admin's
        // names are offered as actors: `allowedActor` would clear the rest.
        pins={{ path, onlyActor: admin ? null : (session?.userUid ?? "") }}
        heading={heading}
        menu={menu}
        dates={dates}
        clear={clear}
      />
    </section>
  );
}

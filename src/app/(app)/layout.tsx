/**
 * The shell for everything behind the session. Proxy has already established
 * that there is one, so nothing here re-checks. Typed against `/` because a
 * route group adds no path segment, the same as the public shell.
 */

import { AppHeader } from "@/components/app/chrome/app-header/app-header";
import { SignedOutListener } from "@/components/common/signed-out-listener/signed-out-listener";
import { PushProbe } from "@/components/common/push-probe/push-probe";
import { SettingsProbe } from "@/components/common/settings-probe/settings-probe";
import { ZoneProbe } from "@/components/common/zone-probe/zone-probe";
import { getSession } from "@/lib/auth/session/session";
import { getMyGroups } from "@/lib/groups/groups";
import type { MyGroup } from "@/lib/groups/groups.types";
import { getMySummary } from "@/lib/notifications/notifications";
import type { NotificationSummary } from "@/lib/notifications/notifications.types";
import { readTimeZone } from "@/lib/time/zone/zone-cookie";

/**
 * Reads the caller's groups for the switcher, best effort.
 *
 * @returns The groups, or none at all: the switcher is chrome, so a failed read
 * costs it rather than costing the page the reader asked for.
 */
async function groupsForSwitcher(): Promise<MyGroup[]> {
  try {
    return await getMyGroups();
  } catch {
    return [];
  }
}

/**
 * Reads the bell's count, best effort.
 *
 * @returns The summary, or an empty one: the badge is chrome, so a failed read
 * costs the count rather than costing the page the reader asked for.
 */
async function summaryForBell(): Promise<NotificationSummary> {
  try {
    return await getMySummary();
  } catch {
    return { unread: 0, newestAt: null };
  }
}

/** Renders the signed-in chrome around a page. */
export default async function AppLayout({ children }: LayoutProps<"/">) {
  const session = await getSession();
  // Started rather than awaited: a layout that awaits blocks its own children,
  // so this would hold every page's reads behind it. The header suspends on it.
  const groups = session ? groupsForSwitcher() : Promise.resolve<MyGroup[]>([]);
  const summary = session
    ? summaryForBell()
    : Promise.resolve<NotificationSummary>({ unread: 0, newestAt: null });
  // A cookie read rather than a request, so it costs the render nothing.
  const timeZone = await readTimeZone();

  return (
    // A grid, not a flex column: under a flex column a page that centres itself
    // with `mx-auto` shrinks to its own text. `grid-cols-1` is load-bearing: an
    // implicit column takes the width of the widest thing on the page.
    <div className="bg-background grid min-h-svh grid-cols-1 grid-rows-[auto_minmax(0,1fr)]">
      <AppHeader
        name={session?.name ?? null}
        photoUid={session?.photoUid ?? null}
        photoUrl={session?.photoUrl ?? null}
        groups={groups}
        summary={summary}
        timeZone={timeZone}
      />
      <main>{children}</main>

      {/* Writes the zone cookie every signed-in page is drawn from. Here rather
          than on the one screen that reads it, so the cookie is already there. */}
      <ZoneProbe />

      {/* Checks the theme cookie against the account's, after the paint rather
          than in front of it, which is where Proxy used to do it. */}
      <SettingsProbe />

      <PushProbe />

      {/* In the shell, so every signed-in page is listening: a sign-out in one
          tab leaves all the others painted as though they were still in. */}
      <SignedOutListener />
    </div>
  );
}

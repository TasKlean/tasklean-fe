/**
 * The chrome every signed-in page shares. Its row is as wide as the page under
 * it, which `HeaderBar` decides, so the brand sits at the window's edge above a
 * group's rail and inside the column everywhere else.
 *
 * The trail is here because it answers "where am I" for every screen inside a
 * group; the rest of the navigation belongs with its screens. Below `lg` four
 * pills do not fit beside a brand and an avatar, so the group switcher stands in
 * for the whole trail and names the one level that matters on a phone.
 */

import Link from "next/link";
import { Suspense } from "react";
import { AddTaskButton } from "@/components/app/chrome/add-task-button/add-task-button";
import { HeaderBar } from "@/components/app/chrome/app-header/header-bar";
import { HeaderBell } from "@/components/app/chrome/app-header/header-bell";
import { HeaderGroups } from "@/components/app/chrome/app-header/header-groups";
import { AccountMenu } from "@/components/common/account-menu/account-menu";
import { BrandMark } from "@/components/common/brand-mark";
import { Greeting } from "@/components/common/greeting";
import type { MyGroup } from "@/lib/groups/groups.types";
import type { NotificationSummary } from "@/lib/notifications/notifications.types";

type AppHeaderProps = {
  name: string | null;
  photoUid: string | null;
  photoUrl: string | null;
  // Still in flight, so the chrome paints before it lands.
  groups: Promise<MyGroup[]>;
  summary: Promise<NotificationSummary>;
  timeZone: string;
};

/** Renders the signed-in header. */
export function AppHeader({
  name,
  photoUid,
  photoUrl,
  groups,
  summary,
  timeZone,
}: Readonly<AppHeaderProps>) {
  return (
    // The height is here rather than on the row inside, border included, so
    // `--spacing-header` is the header's whole outer height: with the border
    // outside it, the rail below stood 1px taller than its row and every group
    // screen scrolled by that pixel. Measured.
    <header className="bg-background/85 border-border/60 md:h-header sticky top-0 z-50 h-16 w-full border-b backdrop-blur-xl">
      <HeaderBar>
        <div className="gap-space-md flex min-w-0 items-center">
          <Link href="/app" className="flex shrink-0 items-center">
            {/* No wordmark on a phone: the logo, the brand, a group name and an
                avatar do not fit at 360px, and the switcher is what is needed. */}
            <BrandMark wordmark="sm-up" />
          </Link>

          {/* A pill of the switcher's own height stands in while the read is
              out, so the name arriving moves nothing beside it. */}
          <Suspense
            fallback={<div className="bg-muted h-11 w-40 rounded-full motion-safe:animate-pulse" />}
          >
            <HeaderGroups groups={groups} />
          </Suspense>
        </div>

        <div className="gap-space-xs flex shrink-0 items-center">
          <AddTaskButton />

          <Greeting
            name={name}
            className="text-label-lg text-muted-foreground px-space-sm hidden whitespace-nowrap sm:block"
          />

          {/* A circle of the bell's own size stands in while the count is
              out, so the avatar beside it does not move when it lands. */}
          <Suspense fallback={<div className="size-11 shrink-0" />}>
            <HeaderBell summary={summary} timeZone={timeZone} />
          </Suspense>

          <AccountMenu name={name} photoUid={photoUid} photoUrl={photoUrl} />
        </div>
      </HeaderBar>
    </header>
  );
}

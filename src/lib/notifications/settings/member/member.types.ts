/**
 * A member's own notification preferences for one group. The response's
 * `events` are resolved: the account's settings and this group's silences are
 * both already applied, so the screen draws what will really arrive without a
 * second read.
 */

import type { EventSetting } from "@/lib/notifications/settings/settings.types";

// Nothing is marked required on the wire, so every field is narrowed before it
// reaches the screen.
export type MemberSettingsResponse = {
  mutedEvents?: (string | undefined)[];
  events?: {
    event?: string;
    entity?: string;
    email?: boolean;
    push?: boolean;
  }[];
};

export type MemberSettingsRequest = {
  mutedEvents: string[];
};

export type MemberSettings = {
  // What this member has silenced in this group, in the backend's catalog
  // order. A name the catalog no longer carries is left out by the backend.
  muted: string[];
  // Every configurable event, resolved for this group.
  events: EventSetting[];
};

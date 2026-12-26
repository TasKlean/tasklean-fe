/**
 * One member's notification preferences for one group, which today is the set
 * of events they have silenced there. The PUT is a full replace, so a save
 * carries the complete list and an event it leaves out is unsilenced.
 */

import "server-only";

import { serverApi } from "@/lib/api/server/server";
import type {
  MemberSettings,
  MemberSettingsRequest,
  MemberSettingsResponse,
} from "@/lib/notifications/settings/member/member.types";
import type { EventSetting } from "@/lib/notifications/settings/settings.types";

/** Builds the path for one membership, which is the only one the caller may read. */
function pathFor(memberUid: string): string {
  return `/api/group-members/${encodeURIComponent(memberUid)}/settings`;
}

/** Narrows one resolved row, reading an absent flag as off. */
function toSetting(
  row: NonNullable<MemberSettingsResponse["events"]>[number],
): EventSetting | null {
  if (!row.event || !row.entity) return null;

  return {
    event: row.event,
    entity: row.entity,
    email: row.email === true,
    push: row.push === true,
  };
}

/** Narrows a response into the rows the screen draws and the silences it holds. */
function toSettings(response: MemberSettingsResponse | undefined): MemberSettings {
  const rows = Array.isArray(response?.events) ? response.events : [];
  const muted = Array.isArray(response?.mutedEvents) ? response.mutedEvents : [];

  return {
    muted: muted.filter((event): event is string => Boolean(event)),
    events: rows.map(toSetting).filter((row): row is EventSetting => row !== null),
  };
}

/**
 * Reads the caller's own preferences for one group.
 *
 * @param memberUid The caller's own membership; the endpoint refuses any other.
 * @returns The silenced events and every configurable event as it resolves here.
 * @throws ApiError on a refusal, including a 404 once the membership has ended.
 */
export async function getMemberSettings(memberUid: string): Promise<MemberSettings> {
  const response = await serverApi<MemberSettingsResponse>(pathFor(memberUid));

  return toSettings(response);
}

/**
 * Replaces the caller's own preferences for one group.
 *
 * @param memberUid The caller's own membership.
 * @param body The complete set of events to silence.
 * @returns The preferences as they now resolve, so the screen can redraw from them.
 * @throws ApiError on a refusal, including a 400 naming an event nobody may configure.
 */
export async function saveMemberSettings(
  memberUid: string,
  body: MemberSettingsRequest,
): Promise<MemberSettings> {
  const response = await serverApi<MemberSettingsResponse>(pathFor(memberUid), {
    method: "PUT",
    body,
  });

  return toSettings(response);
}

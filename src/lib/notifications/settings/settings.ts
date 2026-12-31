/**
 * The caller's own notification settings. The PUT is a full replace that
 * rebuilds the stored document from what arrives, so a save carries every row
 * it wants kept and the quiet hours it is not editing.
 */

import "server-only";

import { serverApi } from "@/lib/api/server/server";
import type {
  EventSetting,
  EventSettingResponse,
  NotificationSettings,
  NotificationSettingsRequest,
  NotificationSettingsResponse,
} from "@/lib/notifications/settings/settings.types";

const PATH = "/api/notification-settings";

/** Narrows one resolved row, reading an absent flag as off. */
function toSetting(response: EventSettingResponse): EventSetting | null {
  if (!response.event || !response.entity) return null;

  return {
    event: response.event,
    entity: response.entity,
    email: response.email === true,
    push: response.push === true,
  };
}

/**
 * Narrows one end of the quiet hours to the clock the picker offers.
 *
 * The seconds are dropped rather than trusted: nothing pins whether a
 * `LocalTime` arrives as `22:00` or `22:00:00`, and the picker matches on the
 * string, so the one with seconds would silently find no row.
 */
function toClock(value: string | null | undefined): string | null {
  const match = /^(\d{2}:\d{2})(:\d{2})?/.exec(value ?? "");

  return match ? match[1] : null;
}

/** Narrows a response into the rows the screen draws and the hours it echoes. */
function toSettings(response: NotificationSettingsResponse | undefined): NotificationSettings {
  const rows = Array.isArray(response?.events) ? response.events : [];
  const events = rows.map(toSetting).filter((setting): setting is EventSetting => setting !== null);

  return {
    events,
    quietHours: {
      start: toClock(response?.quietHoursStart),
      end: toClock(response?.quietHoursEnd),
    },
  };
}

/**
 * Reads the caller's settings, resolved per event.
 *
 * @returns Every configurable event with the pair in effect, which is the
 * account-wide answer: a group's own mutes are not applied to it.
 * @throws SessionExpiredError when the session is gone or refused.
 * @throws ApiError for every other failure.
 */
export async function getNotificationSettings(): Promise<NotificationSettings> {
  return toSettings(await serverApi<NotificationSettingsResponse>(PATH));
}

/**
 * Replaces the whole document.
 *
 * @param body Every row the save wants kept, plus the quiet hours read back
 * unchanged: the endpoint sets them from what arrives, so leaving them out
 * clears them. An empty `events` stores nothing at all, which is how the
 * backend spells "back to the defaults".
 * @returns What it saved, resolved again, which is what the screen believes.
 */
export async function saveNotificationSettings(
  body: NotificationSettingsRequest,
): Promise<NotificationSettings> {
  return toSettings(await serverApi<NotificationSettingsResponse>(PATH, { method: "PUT", body }));
}

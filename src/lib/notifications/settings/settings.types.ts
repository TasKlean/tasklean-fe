/**
 * The `/api/notification-settings` contract. The response mixes two kinds of
 * answer on purpose: `channels` and `entities` report what is *saved*, nulls
 * and all, while `events` reports the *resolved* pair for every configurable
 * event. Only the second is drawn, so no precedence is worked out here.
 * No `server-only`: the form and its schema read these types in the browser.
 */

// Our own names for the two the backend spells EMAIL and PUSH, in the order
// the screen draws its columns: push leads, being the one every event starts
// on. In-app is not one of them: a notification reaches the bell whatever is
// saved here.
export const NOTIFICATION_CHANNELS = ["push", "email"] as const;

export type NotificationChannel = (typeof NOTIFICATION_CHANNELS)[number];

export type ChannelFlags = Record<NotificationChannel, boolean>;

// Nothing is marked `required` in openapi.json, so a response is narrowed
// rather than trusted. `channels` arrives as `{}` when nothing is saved, that
// record alone being serialised without its nulls.
export type ChannelFlagsResponse = {
  email?: boolean | null;
  push?: boolean | null;
};

export type EntityOverrideResponse = ChannelFlagsResponse & {
  entity?: string;
};

// The resolved pair. Both flags are primitives on the wire, so an absent one
// is a contract breach rather than "unset", and is read as off.
export type EventSettingResponse = {
  event?: string;
  entity?: string;
  email?: boolean;
  push?: boolean;
};

export type NotificationSettingsResponse = {
  quietHoursStart?: string | null;
  quietHoursEnd?: string | null;
  // Reported but not writable: the request carries no cadence field at all.
  emailCadence?: string;
  pushCadence?: string;
  channels?: ChannelFlagsResponse;
  entities?: EntityOverrideResponse[];
  events?: EventSettingResponse[];
};

// One row of the screen: which event, which section it sits in, and the pair
// that is in effect right now.
export type EventSetting = ChannelFlags & {
  event: string;
  entity: string;
};

// The two halves travel together because the endpoint refuses one without the
// other, and a save that omits them clears what is stored.
export type QuietHours = {
  start: string | null;
  end: string | null;
};

export type NotificationSettings = {
  // The order the backend listed them in, which is the order they are drawn.
  events: EventSetting[];
  quietHours: QuietHours;
};

// Every row, explicitly: the screen's switches are two-state, so the grid it
// shows is written out in full rather than resolved against a default here.
export type EventOverrideRequest = ChannelFlags & {
  event: string;
};

export type NotificationSettingsRequest = {
  events: EventOverrideRequest[];
  quietHoursStart: string | null;
  quietHoursEnd: string | null;
};
